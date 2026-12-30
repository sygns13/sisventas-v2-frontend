import { randomInt, randomUUID } from 'node:crypto';
import { expect, Locator, Page, test } from '@playwright/test';
import { cerrarSesiones, configurarTotp, escribirClave, IDP, preparar } from './keycloak';

// Login real contra Keycloak y datos reales de organizacion (`task e2e`). Cada prueba usa sus propios usuarios.

const menu = (page: Page) =>
  page.getByRole('navigation', { name: 'Módulos' }).locator('li').allInnerTexts();

const titulo = (page: Page, nombre: string) =>
  page.getByRole('heading', { level: 1, name: nombre });

async function ingresar(page: Page, correo: string, ruta = '/'): Promise<string> {
  const clave = await preparar(correo);
  await page.goto(ruta);
  await escribirClave(page, correo, clave);
  return clave;
}

const RUTAS = {
  'Nueva venta': '/ventas/nueva',
  Ventas: '/ventas',
  Cotizaciones: '/ventas/cotizaciones',
  'Comprobantes SUNAT': '/facturacion',
  'Mi caja': '/caja',
  Catálogo: '/catalogo',
  Clientes: '/clientes',
  Inventario: '/inventario',
  'Precios y promociones': '/precios',
  Compras: '/compras',
  Reportes: '/reportes',
  Configuración: '/configuracion',
} as const;
type Item = keyof typeof RUTAS;

const SIN_PERMISO = 'No tienes permiso para ver esta página';

/** Menú y todas las rutas de un rol contra 02-identidad §5.1 (design §6). El permiso se mira antes que el módulo. */
async function comprobarAcceso(
  page: Page,
  prohibidos: readonly Item[],
  apagados: readonly Item[] = [],
): Promise<void> {
  const items = Object.keys(RUTAS) as Item[];
  expect(await menu(page)).toEqual(
    items.filter((item) => !prohibidos.includes(item) && !apagados.includes(item)),
  );
  const casos = items.map((item): [string, string] => [
    RUTAS[item],
    prohibidos.includes(item)
      ? SIN_PERMISO
      : apagados.includes(item)
        ? 'Módulo no habilitado'
        : item,
  ]);
  casos.push([
    '/configuracion/modulos',
    prohibidos.includes('Configuración') ? SIN_PERMISO : 'Módulos',
  ]);
  for (const [ruta, esperado] of casos) {
    // Por el perfil, para no leer el título de la ruta anterior; sin recargar: el borde limita los logins
    await page.getByRole('link', { name: 'Tu cuenta' }).click();
    await expect(titulo(page, 'Tu cuenta')).toBeVisible();
    await page.evaluate((url) => {
      history.pushState(null, '', url);
      dispatchEvent(new PopStateEvent('popstate'));
    }, ruta);
    await expect(titulo(page, esperado), ruta).toBeVisible();
    expect(new URL(page.url()).pathname).toBe(ruta);
  }
}

/** Abre /graphql/ws desde la página, envía `suscripcion` tras el ack y devuelve lo recibido hasta un error o el cierre. */
const porWebSocket = (page: Page, autorizacion: string, suscripcion?: object) =>
  page.evaluate(
    ([Authorization, payload]) =>
      new Promise<{ type: string; payload?: unknown }[]>((listo) => {
        const recibidos: { type: string; payload?: unknown }[] = [];
        const url = `${location.origin.replace('http', 'ws')}/graphql/ws`;
        const socket = new WebSocket(url, 'graphql-transport-ws');
        const enviar = (mensaje: object) => {
          socket.send(JSON.stringify(mensaje));
        };
        socket.onopen = () => {
          recibidos.push({ type: 'abierto' });
          enviar({ type: 'connection_init', payload: { Authorization } });
        };
        socket.onmessage = ({ data }: MessageEvent<string>) => {
          const mensaje = JSON.parse(data) as { type: string; payload?: unknown };
          recibidos.push(mensaje);
          if (mensaje.type === 'connection_ack') enviar({ id: '1', type: 'subscribe', payload });
          if (mensaje.type === 'error' && payload) socket.close();
        };
        socket.onclose = () => {
          listo(recibidos);
        };
      }),
    [autorizacion, suscripcion] as const,
  );

test('vendedor: N11, vuelve a la ruta pedida, sin tokens a la vista y F5 sin contraseña', async ({
  page,
}) => {
  const consola: string[] = [];
  page.on('console', (m) => consola.push(m.text()));
  const portadores = new Set<string>();
  page.on('request', (p) => {
    if (p.headers().authorization) portadores.add(new URL(p.url()).origin);
  });

  const correo = 'vend-a@a.test';
  const clave = await preparar(correo);
  await page.goto('/clientes?buscar=ana');
  await escribirClave(page, correo, 'Equivocada9!');
  await expect(page.getByText('incorrect').or(page.getByText('no válid')).first()).toBeVisible();
  expect(new URL(page.url()).origin).toBe(IDP); // N11: no entra
  await escribirClave(page, correo, clave);

  await expect(titulo(page, '¿En qué establecimiento estás?')).toBeVisible();
  await page.getByRole('button', { name: 'Almacén Norte' }).click();
  await expect(titulo(page, 'Clientes')).toBeVisible();
  expect(new URL(page.url()).search).toBe('?buscar=ana');
  await expect(page.getByRole('combobox', { name: 'Establecimiento' })).toHaveValue(/e2e02$/);
  await comprobarAcceso(page, ['Mi caja', 'Compras', 'Reportes', 'Configuración']);
  await page.goto('/configuracion');
  await expect(titulo(page, SIN_PERMISO)).toBeVisible();

  await page.reload(); // sesión del IdP: ni contraseña ni volver a elegir establecimiento
  await expect(titulo(page, SIN_PERMISO)).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Establecimiento' })).toHaveValue(/e2e02$/);
  const guardado = await page.evaluate(() =>
    JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage), document.cookie]),
  );
  expect(guardado).toContain('sv.establecimiento.');
  expect(guardado).not.toMatch(/eyJ|sv\.oidc/);
  expect(consola.join('\n')).not.toMatch(/eyJ|code=/);
  expect([...portadores].sort()).toEqual([new URL(page.url()).origin, IDP].sort());
});

for (const [correo, prohibidos, local] of [
  ['cajero-a@a.test', ['Configuración'], 'Tienda Centro'],
  [
    'reportes-a@a.test',
    ['Nueva venta', 'Cotizaciones', 'Mi caja', 'Compras', 'Configuración'],
    'Sin establecimiento asignado',
  ],
] as const) {
  test(`${correo}: menú y rutas de su rol`, async ({ page }) => {
    await ingresar(page, correo);
    await expect(titulo(page, 'Inicio')).toBeVisible();
    await expect(page.locator('header')).toContainText(local);
    await comprobarAcceso(page, prohibidos);
  });
}

test('almacenero de B: menú y rutas de su rol, con módulos apagados', async ({ page }) => {
  await ingresar(page, 'almacen-b@b.test');
  await expect(titulo(page, 'Inicio')).toBeVisible();
  await comprobarAcceso(
    page,
    ['Nueva venta', 'Ventas', 'Cotizaciones', 'Comprobantes SUNAT', 'Mi caja', 'Configuración'],
    ['Inventario', 'Compras'],
  );
  await page.goto('/inventario');
  await expect(titulo(page, 'Módulo no habilitado')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ver módulos' })).toHaveCount(0);
});

test('administrador: TOTP obligatorio, todo el menú y un hash desconocido por WebSocket', async ({
  page,
}) => {
  const consulta = page.waitForRequest('**/graphql');
  await ingresar(page, 'admin-a@a.test');
  await configurarTotp(page);
  await page.getByRole('button', { name: 'Tienda Centro' }).click();
  await expect(titulo(page, 'Inicio')).toBeVisible();
  await comprobarAcceso(page, []);

  // Lo que espera persistidas.ts para recargar (R532)
  const autorizacion = (await consulta).headers().authorization ?? '';
  const recibido = await porWebSocket(page, autorizacion, {
    query: '',
    extensions: { persistedQuery: { version: 1, sha256Hash: '0'.repeat(64) } },
  });
  expect(recibido.at(-1)).toMatchObject({
    type: 'error',
    payload: [{ extensions: { code: 'PERSISTED_QUERY_NOT_FOUND' } }],
  });
});

test('propietario: renueva con actividad; si la sesión terminó, expira y vuelve a su ruta', async ({
  page,
}) => {
  await page.clock.install();
  const correo = 'dueno-a@a.test';
  const clave = await ingresar(page, correo);
  await page.getByRole('button', { name: 'Tienda Centro' }).click();
  await expect(titulo(page, 'Inicio')).toBeVisible();
  await comprobarAcceso(page, []);

  const renovacion = () =>
    page.waitForResponse(
      (r) => r.url().endsWith('/token') && !!r.request().postData()?.includes('refresh_token'),
    );
  let respuesta = renovacion();
  await page.getByRole('link', { name: 'Clientes' }).click();
  await page.clock.fastForward(545_000);
  expect((await respuesta).status()).toBe(200);
  await expect(titulo(page, 'Clientes')).toBeVisible();

  await cerrarSesiones(correo);
  respuesta = renovacion();
  await page.getByRole('link', { name: 'Catálogo' }).click();
  await page.clock.fastForward(545_000);
  expect((await respuesta).status()).toBe(400);
  await expect(titulo(page, 'Tu sesión expiró')).toBeVisible();
  await page.clock.setSystemTime(new Date());
  await page.getByRole('link', { name: 'Ingresar' }).click();
  await escribirClave(page, correo, clave);
  await expect(titulo(page, 'Catálogo')).toBeVisible();
});

// Las dos usan admin-b@b.test y `preparar` cierra sus sesiones: una después de la otra, en el mismo worker
test.describe('administrador de B', () => {
  test.describe.configure({ mode: 'default' });

  test('dos pestañas renuevan cada una lo suyo sin cerrar la sesión de la otra', async ({
    page,
    context,
  }) => {
    await context.clock.install();
    await ingresar(page, 'admin-b@b.test');
    await expect(titulo(page, 'Inicio')).toBeVisible();
    const otra = await context.newPage();
    await otra.goto('/');
    await expect(titulo(otra, 'Inicio')).toBeVisible();
    const estados: number[] = [];
    context.on('response', (r) => {
      if (r.request().postData()?.includes('grant_type=refresh_token')) estados.push(r.status());
    });
    for (const total of [2, 4]) {
      for (const pestana of [page, otra]) await pestana.locator('h1').click();
      await context.clock.fastForward(545_000);
      await expect.poll(() => estados).toHaveLength(total);
      await context.clock.setSystemTime(new Date());
    }
    expect(estados).toEqual([200, 200, 200, 200]);
    await expect(titulo(page, 'Inicio')).toBeVisible();
    await expect(titulo(otra, 'Inicio')).toBeVisible();
  });

  test('producto con dos unidades y precio; su promoción por volumen, en el simulador', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const marca = `E2E-SPA-${randomUUID().slice(0, 8).toUpperCase()}`;
    await ingresar(page, 'admin-b@b.test', '/catalogo/categorias');
    const dialogo = page.getByRole('dialog');
    const crear = async (boton: string, campos: Readonly<Record<string, string>>) => {
      await page.getByRole('button', { name: boton }).click();
      for (const [campo, valor] of Object.entries(campos)) {
        await dialogo.getByRole('textbox', { name: campo }).fill(valor);
      }
      const sunat = dialogo.getByRole('combobox', { name: 'Código SUNAT' });
      if (await sunat.isVisible()) await sunat.selectOption({ value: 'BX' });
      await dialogo.getByRole('button', { name: 'Guardar' }).click();
      await expect(dialogo).toBeHidden();
    };
    await crear('Nueva categoría', { Nombre: marca });
    await page.getByRole('link', { name: 'Unidades de medida' }).click();
    await crear('Nueva unidad', { Nombre: `${marca} caja`, Abreviatura: marca.slice(-6) });
    await crear('Nueva unidad', {
      Nombre: `${marca} palé`,
      Abreviatura: `${marca.slice(-6)}P`,
      'Factor sugerido': '10',
    });

    // Producto: datos, dos unidades y sus precios, en un solo guardado
    await page.getByRole('link', { name: 'Productos' }).click();
    await page.getByRole('link', { name: 'Nuevo producto' }).click();
    const elegir = async (campo: Locator, texto: string) => {
      await campo.fill(texto);
      const opcion = page.getByRole('option', { name: texto });
      await opcion.click();
      // Al cerrarse la lista, el foco vuelve al campo: antes de eso, se lo quitaría al siguiente
      await expect(opcion).toBeHidden();
    };
    await page.getByRole('textbox', { name: 'Código', exact: true }).fill(marca);
    await page.getByRole('textbox', { name: 'Nombre' }).fill(`Papel ${marca}`);
    await elegir(page.getByRole('combobox', { name: 'Categoría' }), marca);
    await page.getByRole('tab', { name: 'Unidades de venta' }).click();
    await page.getByRole('button', { name: 'Agregar unidad' }).click();
    const unidades = page.getByRole('combobox', { name: 'Unidad de medida' });
    await elegir(unidades.nth(0), `${marca} caja`);
    await elegir(unidades.nth(1), `${marca} palé`);
    await expect(page.getByRole('textbox', { name: 'Factor' }).nth(1)).toHaveValue('10');
    await page.getByRole('tab', { name: 'Precio' }).click();
    // La lista predeterminada de B puede llevar o no impuestos: 118 con IGV es 100 sin él
    const conIgv = (await page.getByText('Sus precios incluyen impuestos').count()) > 0;
    await page
      .getByRole('textbox', { name: `Precio por ${marca} caja` })
      .fill(conIgv ? '118' : '100');
    await page
      .getByRole('textbox', { name: `Precio por ${marca} palé` })
      .fill(conIgv ? '1062' : '900');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Producto guardado.')).toBeVisible();
    await expect(titulo(page, `Papel ${marca}`)).toBeVisible();
    await expect(page).toHaveURL(/\/catalogo\/productos\/[0-9a-f-]{36}$/);
    await expect(page.getByText('Sin IGV S/ 100.00 · con IGV S/ 118.00')).toBeVisible();
    await expect(page.getByText('Sin IGV S/ 900.00 · con IGV S/ 1,062.00')).toBeVisible();

    // Promoción por volumen: 10 unidades base, −5 %
    await page.getByRole('link', { name: 'Precios y promociones' }).click();
    await page.getByRole('button', { name: 'Nueva promoción' }).click();
    // El diálogo enfoca su primer campo al terminar de abrirse: antes de eso, le quitaría el foco al selector
    await expect(dialogo.getByRole('textbox', { name: 'Nombre' })).toBeFocused();
    await dialogo.getByRole('textbox', { name: 'Nombre' }).fill(`${marca} volumen`);
    await elegir(dialogo.getByRole('combobox', { name: 'Producto' }), `Papel ${marca}`);
    await dialogo.getByRole('textbox', { name: 'Cantidad mínima' }).fill('10');
    await dialogo.getByRole('textbox', { name: 'Descuento' }).fill('5');
    const hoy = await dialogo.getByLabel('Rige desde').inputValue();
    await dialogo.getByLabel('Hasta').fill(hoy);
    await dialogo.getByRole('button', { name: 'Guardar' }).click();
    await expect(dialogo).toBeHidden();
    const fila = page.getByRole('row', { name: `${marca} volumen` });
    await expect(fila).toContainText('Activa');

    // El simulador ya muestra el caso que la cumple: 10 cajas
    const simulador = page.getByRole('complementary');
    await expect(simulador).toContainText('Cumple: 10 o más en el mismo pedido');
    await expect(simulador).toContainText('Subtotal sin IGVS/ 950.00');
    await expect(simulador.locator('.total')).toContainText('S/ 1,121.00');
    await simulador.getByRole('button', { name: 'Restar una unidad' }).click();
    await expect(simulador).toContainText('No cumple. Se aplica si: 10 o más');
    await expect(simulador.locator('.total')).toContainText('S/ 1,062.00');
    // Un palé son 10 unidades base
    await simulador.getByRole('combobox', { name: 'Unidad' }).selectOption(`${marca} palé`);
    await simulador.getByRole('textbox', { name: 'Cantidad' }).fill('1');
    await expect(simulador).toContainText('Cumple: 10 o más');
    await expect(simulador.locator('.total')).toContainText('S/ 1,008.90');

    // Pausada deja de aplicarse, y el producto inactivo sale del catálogo: no afectan a las demás pruebas de B
    await fila.getByRole('button').click();
    await dialogo.getByRole('button', { name: 'Pausar' }).click();
    await expect(fila).toContainText('Pausada');
    await page.getByRole('link', { name: 'Catálogo' }).click();
    await page.getByRole('searchbox', { name: 'Buscar' }).fill(marca);
    await expect(page.getByRole('row')).toHaveCount(2);
    await page.getByRole('link', { name: 'Editar producto' }).click();
    await page.getByRole('button', { name: 'Desactivar' }).click();
    await expect(page.getByRole('button', { name: 'Activar' })).toBeVisible();
  });

  test('cliente con RUC: consulta a SUNAT, crédito, condición en segundo plano y repetido', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await ingresar(page, 'admin-b@b.test', '/clientes');
    const dialogo = page.getByRole('dialog');
    const numero = dialogo.getByRole('textbox', { name: 'Número' });
    const nombre = dialogo.getByRole('textbox', { name: 'Nombre' });
    const guardar = dialogo.getByRole('button', { name: 'Guardar' });
    const nuevo = async (ruc: string) => {
      await page.getByRole('button', { name: 'Nuevo cliente' }).click();
      await numero.fill(ruc);
    };
    const detalle = page.getByRole('complementary');
    const buscar = page.getByRole('searchbox', { name: 'Buscar' });
    const desactivar = async () => {
      await detalle.getByRole('button', { name: 'Desactivar' }).click();
      await expect(detalle.getByRole('button', { name: 'Activar' })).toBeVisible();
    };

    // La consulta completa los datos, y el alta ya nace con su condición y su línea
    const habido = rucSimulado('10');
    await nuevo(habido);
    await dialogo.getByRole('button', { name: 'Consultar SUNAT' }).click();
    await expect(dialogo.getByRole('status')).toHaveText('En SUNAT: Activo · Habido');
    await expect(nombre).toHaveValue(`EMPRESA SIMULADA ${habido.slice(2, 10)} S.A.C.`);
    await dialogo.getByRole('textbox', { name: 'Línea de crédito' }).fill('1500');
    await guardar.click();
    await expect(dialogo).toBeHidden();
    await expect(detalle).toContainText(`RUC ${habido} · AV. SIMULADA NRO 123`);
    await expect(detalle).toContainText('Activo · Habido');
    await expect(detalle).toContainText('DisponibleS/ 1,500.00');
    await buscar.fill(habido);
    await expect(page.getByRole('row')).toHaveCount(2);
    await expect(page.getByRole('row').nth(1)).toContainText('S/ 0.00 de S/ 1,500.00');

    // El mismo RUC otra vez: ofrece el que ya existe
    await nuevo(habido);
    await nombre.fill('Repetido');
    await guardar.click();
    await expect(numero).toHaveAccessibleDescription(/Ya existe un cliente/);
    await dialogo.getByRole('button', { name: 'Ver el cliente existente' }).click();
    await expect(dialogo).toBeHidden();
    await desactivar();

    // Sin consultar antes, la condición llega sola; un no habido queda sin crédito
    const noHabido = rucSimulado('01');
    await nuevo(noHabido);
    await nombre.fill('E2E SPA no habido');
    await dialogo.getByRole('textbox', { name: 'Línea de crédito' }).fill('500');
    await guardar.click();
    await expect(dialogo).toBeHidden();
    await expect(detalle).toContainText('E2E SPA no habido');
    await expect(detalle).toContainText('Activo · No habido', { timeout: 15_000 });
    await expect(detalle).toContainText('Línea de S/ 500.00 bloqueada mientras figure');
    await desactivar();
  });
});

/** RUC inventado de `simulador-ruc`: los dígitos 9 y 10 dicen qué responde (01, no habido; 10, habido). */
function rucSimulado(caso: string): string {
  const base = `20${String(randomInt(1e6)).padStart(6, '0')}${caso}`;
  const suma = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2].reduce((s, peso, i) => s + peso * Number(base[i]), 0);
  return `${base}${(11 - (suma % 11)) % 10}`;
}

test('dos empresas: elige, cambia sin contraseña y la otra pestaña la sigue', async ({
  page,
  context,
}) => {
  await ingresar(page, 'multi@x.test', '/clientes');
  await expect(titulo(page, '¿En qué empresa vas a trabajar?')).toBeVisible();
  const opciones = page.locator('sv-lista-opciones li button');
  await expect(opciones).toHaveCount(2);
  const nombres = await opciones.allInnerTexts();
  const [a = '', b = ''] = nombres.sort();
  await page.getByRole('button', { name: a }).click();
  await expect(titulo(page, 'Clientes')).toBeVisible();
  expect(await menu(page)).toHaveLength(12);

  await page.getByRole('combobox', { name: 'Empresa', exact: true }).selectOption({ label: b });
  await expect(titulo(page, 'Inicio')).toBeVisible();
  await expect.poll(() => menu(page)).not.toContain('Configuración');
  await page.reload();
  await expect(page.locator('.usuario')).toContainText('Vendedor');

  const otra = await context.newPage();
  await otra.goto('/');
  await expect(otra.locator('.usuario')).toContainText('Vendedor');
  await otra.getByRole('combobox', { name: 'Empresa', exact: true }).selectOption({ label: a });
  await expect(otra.locator('.usuario')).toContainText('Administrador');
  await expect(page.getByRole('status')).toContainText('Cambiaste de empresa en otra pestaña');
  await expect(page.locator('.usuario')).toContainText('Administrador');

  // Salir en una pestaña cierra las dos
  await otra.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(otra.locator('#username')).toBeVisible();
  await expect(titulo(page, 'Tu sesión expiró')).toBeVisible();
});

test('plataforma: sin empresa, solo puede cerrar sesión', async ({ page }) => {
  await ingresar(page, 'plataforma@x.test');
  await configurarTotp(page);
  await expect(titulo(page, 'Tu cuenta no tiene una empresa')).toBeVisible();
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page.locator('#username')).toBeVisible();
});

test('el WebSocket llega al router: la CSP lo permite y un token falso se rechaza', async ({
  page,
}) => {
  await page.goto('/sesion-expirada');
  const recibido = (await porWebSocket(page, 'Bearer falso')).map(({ type }) => type);
  // El router acepta la conexión y luego la cierra con un error, sin datos
  expect(recibido).toContain('abierto');
  expect(recibido.at(-1)).toBe('error');
  expect(recibido).not.toContain('next');
});
