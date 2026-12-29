import { expect, Page, test } from '@playwright/test';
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

const TODO = [
  'Nueva venta',
  'Ventas',
  'Cotizaciones',
  'Comprobantes SUNAT',
  'Mi caja',
  'Catálogo',
  'Clientes',
  'Inventario',
  'Precios y promociones',
  'Compras',
  'Reportes',
  'Configuración',
];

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
  expect(await menu(page)).toHaveLength(8);
  await page.goto('/configuracion');
  await expect(titulo(page, 'No tienes permiso para ver esta página')).toBeVisible();

  await page.reload(); // sesión del IdP: ni contraseña ni volver a elegir establecimiento
  await expect(titulo(page, 'No tienes permiso para ver esta página')).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Establecimiento' })).toHaveValue(/e2e02$/);
  const guardado = await page.evaluate(() =>
    JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage), document.cookie]),
  );
  expect(guardado).toContain('sv.establecimiento.');
  expect(guardado).not.toMatch(/eyJ|sv\.oidc/);
  expect(consola.join('\n')).not.toMatch(/eyJ|code=/);
  expect([...portadores].sort()).toEqual([new URL(page.url()).origin, IDP].sort());
});

for (const [correo, total, ausentes, local] of [
  ['cajero-a@a.test', 11, ['Configuración'], 'Tienda Centro'],
  [
    'reportes-a@a.test',
    7,
    ['Nueva venta', 'Cotizaciones', 'Mi caja', 'Compras', 'Configuración'],
    'Sin establecimiento asignado',
  ],
] as const) {
  test(`${correo}: ${total} ítems y sus rutas`, async ({ page }) => {
    await ingresar(page, correo);
    await expect(titulo(page, 'Inicio')).toBeVisible();
    await expect(page.locator('header')).toContainText(local);
    const visibles = await menu(page);
    expect(visibles).toHaveLength(total);
    for (const ausente of ausentes) expect(visibles).not.toContain(ausente);
    await page.goto('/configuracion/modulos');
    await expect(titulo(page, 'No tienes permiso para ver esta página')).toBeVisible();
  });
}

test('almacenero de B: los módulos apagados no están en el menú ni en su ruta', async ({
  page,
}) => {
  await ingresar(page, 'almacen-b@b.test');
  await expect(titulo(page, 'Inicio')).toBeVisible();
  expect(await menu(page)).toEqual(['Catálogo', 'Clientes', 'Precios y promociones', 'Reportes']);
  await page.goto('/inventario');
  await expect(titulo(page, 'Módulo no habilitado')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ver módulos' })).toHaveCount(0);
  await page.goto('/ventas/nueva');
  await expect(titulo(page, 'No tienes permiso para ver esta página')).toBeVisible();
});

test('administrador: TOTP obligatorio y todo el menú', async ({ page }) => {
  await ingresar(page, 'admin-a@a.test');
  await configurarTotp(page);
  await page.getByRole('button', { name: 'Tienda Centro' }).click();
  await expect(titulo(page, 'Inicio')).toBeVisible();
  expect(await menu(page)).toEqual(TODO);
});

test('propietario: renueva con actividad; si la sesión terminó, expira y vuelve a su ruta', async ({
  page,
}) => {
  await page.clock.install();
  const correo = 'dueno-a@a.test';
  const clave = await ingresar(page, correo);
  await page.getByRole('button', { name: 'Tienda Centro' }).click();
  await expect(titulo(page, 'Inicio')).toBeVisible();
  expect(await menu(page)).toEqual(TODO);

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
  const recibido = await page.evaluate(
    () =>
      new Promise<string[]>((listo) => {
        const eventos: string[] = [];
        const url = `${location.origin.replace('http', 'ws')}/graphql/ws`;
        const socket = new WebSocket(url, 'graphql-transport-ws');
        const payload = { Authorization: 'Bearer falso' };
        socket.onopen = () => {
          eventos.push('abierto');
          socket.send(JSON.stringify({ type: 'connection_init', payload }));
        };
        socket.onmessage = ({ data }: MessageEvent<string>) => {
          eventos.push((JSON.parse(data) as { type: string }).type);
        };
        socket.onclose = () => {
          listo(eventos);
        };
      }),
  );
  // El router acepta la conexión y luego la cierra con un error, sin datos
  expect(recibido).toContain('abierto');
  expect(recibido.at(-1)).toBe('error');
  expect(recibido).not.toContain('next');
});
