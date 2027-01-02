import { randomInt, randomUUID } from 'node:crypto';
import { APIRequestContext, Browser, expect, Page, request, test } from '@playwright/test';
import { EMPRESA_B, escribirClave, idDe, pedirSnapshot, preparar, sql } from './keycloak';
import { publicar, uuid7 } from './nats';

// Inventario contra el stack, con la empresa B de la semilla: la prueba enciende sus módulos, crea dos almacenes y un producto con
// lotes, y al terminar deja el stock en 0, lo da todo de baja y devuelve los módulos a como estaban (como la e2e de inventario).

const ADMIN = 'admin-b@b.test';
const ALMACENERO = 'almacen-b@b.test';
const marca = `E2E-SPA-${randomUUID().slice(0, 8).toUpperCase()}`;
const DE_B = `tenant_id = '${EMPRESA_B}'`;
const MODULOS = {
  INVENTARIO: 'inventario',
  CAJA: 'caja',
  COMPRAS: 'compras',
  PROMOCIONES: 'promociones',
  FACTURACION_ELECTRONICA: 'facturacionElectronica',
} as const;

const inventario = (consulta: string) => sql(consulta, 'inventario');

const limpieza: (() => unknown)[] = [];
let admin: APIRequestContext;
let origen = '';
let destino = '';
let producto = '';
let unidad = '';

async function pedir<T>(
  metodo: string,
  ruta: string,
  data: object = {},
  version?: number,
): Promise<T> {
  const respuesta = await admin.fetch(`/api${ruta}`, {
    method: metodo,
    data,
    headers: {
      'Idempotency-Key': randomUUID(),
      ...(version && { 'If-Match': `"${version}"` }),
    },
  });
  const texto = await respuesta.text();
  expect(respuesta.ok(), `${metodo} ${ruta}: ${respuesta.status()} ${texto}`).toBe(true);
  return (texto ? JSON.parse(texto) : undefined) as T;
}

async function crear<T extends { id: string }>(ruta: string, data: object): Promise<T> {
  const creado = await pedir<T>('POST', ruta, data);
  limpieza.push(() => pedir('POST', `${ruta}/${creado.id}/desactivar`));
  return creado;
}

/** Contexto REST con el token del administrador de B, tomado de su sesión en el navegador. */
async function abrirAdmin(browser: Browser, baseURL: string): Promise<APIRequestContext> {
  const contexto = await browser.newContext({ baseURL, ignoreHTTPSErrors: true });
  const page = await contexto.newPage();
  const clave = await preparar(ADMIN);
  const consulta = page.waitForRequest('**/graphql');
  await page.goto('/');
  await escribirClave(page, ADMIN, clave);
  const Authorization = (await consulta).headers().authorization ?? '';
  await contexto.close();
  return request.newContext({
    baseURL,
    ignoreHTTPSErrors: true,
    extraHTTPHeaders: { Authorization },
  });
}

async function encenderModulos(): Promise<void> {
  const encendidos = sql(`SELECT modulo FROM modulos_empresa WHERE habilitado AND ${DE_B}`).split(
    /\s+/,
  );
  const antes = Object.fromEntries(
    Object.entries(MODULOS).map(([modulo, campo]) => [campo, encendidos.includes(modulo)]),
  );
  const guardar = (modulos: object) =>
    pedir(
      'PUT',
      '/organizacion/modulos',
      modulos,
      Number(sql(`SELECT version_modulos FROM empresas WHERE id = '${EMPRESA_B}'`)),
    );
  limpieza.push(() => guardar(antes));
  await guardar({ ...antes, inventario: true, facturacionElectronica: true });
  await expect
    .poll(() => inventario(`SELECT modulo_on AND facturacion_on FROM estado_tenant WHERE ${DE_B}`))
    .toBe('t');
}

const estadoInventario = () => inventario(`SELECT estado FROM estado_tenant WHERE ${DE_B}`);

/** Cierra el conteo inicial de los establecimientos de B, también los que dejaron otras pruebas, salvo el de origen. */
async function cerrarOtrosConteos(): Promise<void> {
  // Otras pruebas borran sus establecimientos de organizacion, pero no de la réplica: el avance no podría mostrarlos
  const vigentes = sql(`SELECT id FROM establecimientos WHERE ${DE_B}`).split(/\s+/);
  inventario(`UPDATE r_establecimientos SET activo = false
    WHERE ${DE_B} AND activo AND id NOT IN (${vigentes.map((id) => `'${id}'`).join()})`);
  if (estadoInventario() !== 'INICIALIZANDO') return;
  const locales = inventario(
    `SELECT id FROM r_establecimientos WHERE activo AND id <> '${origen}' AND ${DE_B}`,
  );
  for (const id of locales.split(/\s+/)) {
    await pedir('POST', `/inventario/conteo-inicial/${id}/cerrar`, { aceptarAvisos: true });
  }
}

const mover = (tipo: string, establecimientoId: string, motivoCodigo: string, linea: object) =>
  pedir('POST', '/inventario/movimientos', {
    tipo,
    establecimientoId,
    motivoCodigo,
    lineas: [{ productoId: producto, productoUnidadId: unidad, ...linea }],
  });

async function vaciar(): Promise<void> {
  for (const local of [origen, destino]) {
    const queda = inventario(
      `SELECT trim_scale(fisico) FROM existencias WHERE fisico > 0
         AND producto_id = '${producto}' AND establecimiento_id = '${local}'`,
    );
    if (queda) await mover('RETIRO', local, 'MERMA', { cantidad: queda });
  }
}

/**
 * Los usuarios solo existen en el IdP: aquí, el administrador con todos los establecimientos y el almacenero con los dos de la
 * prueba, que Inventario exige (07-inventario H-INV-11). La versión sale de la hora: mayor que la que dejó otra corrida.
 */
async function asignarEstablecimientos(): Promise<void> {
  const [idAdmin, id] = [await idDe(ADMIN), await idDe(ALMACENERO)];
  const ids = `('${idAdmin}', '${id}')`;
  const borrar = `DELETE FROM usuario_establecimientos WHERE ${DE_B} AND usuario_id IN ${ids};
    DELETE FROM usuarios_empresa WHERE ${DE_B} AND id IN ${ids};`;
  // Un inventario anterior a 07-inventario T11 no tiene esas réplicas ni las exige
  const conUsuarios = inventario(`SELECT to_regclass('r_usuarios') IS NOT NULL`) === 't';
  limpieza.push(() => {
    sql(borrar);
    if (conUsuarios) {
      inventario(`DELETE FROM r_usuario_establecimientos WHERE ${DE_B} AND usuario_id IN ${ids};
        DELETE FROM r_usuarios WHERE ${DE_B} AND usuario_id IN ${ids};`);
    }
  });
  const version = '(extract(epoch FROM now()) - 1700000000)::integer';
  sql(`${borrar}
    INSERT INTO usuarios_empresa
      (id, tenant_id, email, nombres, apellidos, roles, todos_establecimientos, estado, version)
      VALUES ('${idAdmin}', '${EMPRESA_B}', '${ADMIN}', 'E2E', 'SPA', '{empresa-admin}', true, 'ACTIVO', ${version}),
             ('${id}', '${EMPRESA_B}', '${ALMACENERO}', 'E2E', 'SPA', '{almacenero}', false, 'ACTIVO', ${version});
    INSERT INTO usuario_establecimientos
      VALUES ('${EMPRESA_B}', '${id}', '${origen}'), ('${EMPRESA_B}', '${id}', '${destino}');`);
  if (!conUsuarios) return;
  pedirSnapshot(EMPRESA_B);
  await expect
    .poll(() =>
      inventario(
        `SELECT count(*) FROM r_usuario_establecimientos WHERE establecimiento_id IN ('${origen}', '${destino}')`,
      ),
    )
    .toBe('2');
}

test.describe.configure({ mode: 'serial', timeout: 90_000 });

test.beforeAll(async ({ browser }, { project }) => {
  admin = await abrirAdmin(browser, project.use.baseURL ?? '');
  await encenderModulos();
  const local = async (n: number) =>
    (
      await crear('/organizacion/establecimientos', {
        nombre: `Almacén ${n} ${marca}`,
        codigo: `${marca}${n}`,
        codigoSunat: String(randomInt(1000, 10_000)),
        // El último punto de venta no se puede dar de baja
        esPuntoVenta: false,
        esAlmacen: true,
        direccion: `Jr. E2E ${n}`,
        ubigeo: '150101',
      })
    ).id;
  origen = await local(1);
  destino = await local(2);
  const categoria = await crear('/catalogo/categorias', { nombre: marca });
  const medida = await crear('/catalogo/unidades-medida', {
    nombre: `${marca} und`,
    abreviatura: `U${marca.slice(-6)}`,
    codigoSunat: 'NIU',
  });
  const creado = await crear<{ id: string; unidades: { id: string }[] }>('/catalogo/productos', {
    codigo: marca,
    nombre: `Yogur ${marca}`,
    categoriaId: categoria.id,
    afectacionIgv: '10',
    controlaLotes: true,
    stockMinimo: '10',
    unidades: [{ unidadMedidaId: medida.id, factor: '1', esBase: true }],
  });
  producto = creado.id;
  unidad = creado.unidades[0]?.id ?? '';
  await asignarEstablecimientos();
  await expect
    .poll(() =>
      inventario(
        `SELECT (SELECT count(*) FROM r_producto_unidades WHERE producto_id = '${producto}')
              + (SELECT count(*) FROM r_establecimientos WHERE id IN ('${origen}', '${destino}'))`,
      ),
    )
    .toBe('3');
  await cerrarOtrosConteos();
  limpieza.push(vaciar);
});

test.afterAll(async () => {
  const fallos: unknown[] = [];
  for (const deshacer of limpieza.reverse()) {
    try {
      await deshacer();
    } catch (error) {
      fallos.push(error);
    }
  }
  expect(fallos).toEqual([]);
});

async function ingresar(page: Page, ruta: string): Promise<void> {
  const clave = await preparar(ALMACENERO);
  await page.goto(ruta);
  await escribirClave(page, ALMACENERO, clave);
  await page.getByRole('button', { name: `Almacén 1 ${marca}` }).click();
}

test('conteo inicial: al finalizar el último establecimiento, el inventario queda activo', async ({
  page,
}) => {
  test.skip(estadoInventario() === 'ACTIVO', 'B ya tenía Inventario encendido y contado');
  await ingresar(page, '/inventario');
  await page.getByRole('link', { name: 'Ver el avance' }).click();
  const fila = page.getByRole('row', { name: `Almacén 1 ${marca}` });
  await expect(fila).toContainText('En curso');
  await fila.getByRole('button', { name: 'Finalizar conteo' }).click();
  await expect(page.getByText('No hay un conteo inicial en curso')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Conteo inicial' })).toHaveCount(0);
  expect(estadoInventario()).toBe('ACTIVO');
});

test('ingreso con lote nuevo y transferencia con guía, hasta que SUNAT la acepta', async ({
  page,
}) => {
  await ingresar(page, `/inventario?buscar=${marca}`);
  const dialogo = page.getByRole('dialog', { name: 'Registrar movimiento' });
  const abrir = async (boton: string) => {
    await page.getByRole('button', { name: boton }).click();
    await expect(dialogo.getByRole('combobox', { name: 'Tipo' })).toBeFocused();
  };
  const elegirProducto = async () => {
    await dialogo.getByRole('combobox', { name: 'Producto' }).fill(marca);
    const opcion = page.getByRole('option', { name: `Yogur ${marca}` });
    await opcion.click();
    await expect(opcion).toBeHidden();
  };
  const registrar = async () => {
    await dialogo.getByRole('button', { name: 'Registrar' }).click();
    await expect(dialogo).toBeHidden();
  };

  await abrir('Registrar movimiento');
  await dialogo.getByRole('combobox', { name: 'Tipo' }).selectOption('Ingreso libre');
  await dialogo.getByRole('combobox', { name: 'Motivo' }).selectOption('Bonificación');
  await elegirProducto();
  await dialogo.getByRole('combobox', { name: 'Lote' }).selectOption('Lote nuevo');
  await dialogo.getByRole('textbox', { name: 'Código del lote' }).fill(`L-${marca}`);
  await dialogo.getByRole('textbox', { name: 'Cantidad' }).fill('24');
  await registrar();
  const fila = page.getByRole('row', { name: marca });
  await expect(fila.getByRole('cell').nth(1)).toHaveText('24');

  await page.getByRole('link', { name: 'Transferencias' }).click();
  await abrir('Nueva transferencia');
  await dialogo.getByRole('combobox', { name: 'Destino' }).selectOption(`Almacén 2 ${marca}`);
  await elegirProducto();
  await dialogo.getByRole('textbox', { name: 'Cantidad' }).fill('12');
  await dialogo.getByRole('checkbox', { name: 'Emitir guía' }).check();
  for (const [campo, valor] of [
    ['Peso bruto', '12.5'],
    ['Placa', 'abc-123'],
    ['Número de documento', '00000000'],
    ['Nombres', 'Conductor'],
    ['Apellidos', 'De Prueba'],
    ['Licencia', 'Q00000000'],
  ] as const) {
    await dialogo.getByRole('textbox', { name: campo }).fill(valor);
  }
  await registrar();
  const traslado = page.getByRole('row', { name: `Yogur ${marca}` });
  await expect(traslado).toContainText('Pendiente');

  // Facturación emite la guía y SUNAT la acepta; el estado se ve al actualizar (R639)
  const transferencia = inventario(
    `SELECT id FROM documentos_movimiento WHERE ${DE_B} AND tipo = 'TRANSFERENCIA' AND establecimiento_id = '${origen}'`,
  );
  const guia = {
    guiaId: uuid7(),
    origenTipo: 'TRANSFERENCIA',
    origenId: transferencia,
    serie: 'T001',
    numero: 12,
  };
  await publicar('facturacion', 'GuiaRemisionEmitida', guia.guiaId, 1, {
    ...guia,
    estado: 'FIRMADO',
    cdr: null,
  });
  const estado = () =>
    inventario(
      `SELECT guia->>'guiaId', guia->>'estado' FROM documentos_movimiento WHERE id = '${transferencia}'`,
    );
  await expect.poll(estado).toBe(`${guia.guiaId}|PENDIENTE`);
  await publicar('facturacion', 'GuiaRemisionEstadoCambiado', guia.guiaId, 2, {
    ...guia,
    estado: 'ACEPTADO',
    cdr: { codigo: '0', descripcion: 'Aceptada', observaciones: [] },
  });
  await expect.poll(estado).toBe(`${guia.guiaId}|ACEPTADA`);
  await page.getByRole('button', { name: 'Actualizar guías' }).click();
  await expect(traslado).toContainText('Aceptada');
  await expect(traslado).toContainText('T001-00000012');

  await page.getByRole('link', { name: 'Kardex' }).click();
  await expect(page.getByRole('row', { name: 'Transferencia, salida' })).toContainText('−12');
});

test('el stock se actualiza solo tras una venta', async ({ page }) => {
  await ingresar(page, `/inventario?buscar=${marca}`);
  const celdas = page.getByRole('row', { name: marca }).getByRole('cell');
  await expect(celdas.nth(1)).toHaveText('12');
  // La suscripción tarda un momento en quedar activa
  await page.waitForTimeout(2000);
  let navegaciones = 0;
  page.on('framenavigated', () => navegaciones++);

  const venta = {
    ventaId: uuid7(),
    establecimientoId: origen,
    lineas: [
      {
        lineaId: '1',
        productoId: producto,
        unidadId: unidad,
        cantidad: '5',
        factor: '1',
        cantidadBase: '5',
      },
    ],
  };
  await publicar('ventas', 'VentaPorConfirmar', venta.ventaId, 1, venta);
  await expect(celdas.nth(1)).toHaveText('7');
  await expect(celdas.nth(2)).toHaveText('5');

  const reservaId = inventario(`SELECT id FROM reservas WHERE venta_id = '${venta.ventaId}'`);
  await publicar('ventas', 'VentaConfirmada', venta.ventaId, 2, {
    ...venta,
    reservaId,
    comprobante: { tipo: '01', serie: 'F001', numero: 412 },
  });
  await expect(celdas.nth(2)).toHaveText('0');
  await expect(celdas.nth(1)).toHaveText('7');
  await expect(page.getByRole('row', { name: marca })).toContainText('Stock bajo');
  await expect(page.getByRole('complementary')).toContainText('Salida · venta F001-00000412');
  expect(navegaciones).toBe(0);
});
