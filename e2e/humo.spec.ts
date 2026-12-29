import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { simularIdp } from './idp-simulado';

test('la app arranca sin errores ni violaciones de la CSP', async ({ page }) => {
  const errores: string[] = [];
  page.on('pageerror', (e) => errores.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errores.push(m.text());
  });
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) => {
      console.error(`CSP: ${e.violatedDirective} ${e.blockedURI}`);
    });
  });

  const { graphql } = await simularIdp(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Inicio' })).toBeVisible();
  // En producción viaja el hash, nunca el documento (H-GQL-03)
  expect(graphql).toHaveLength(1);
  expect(Object.keys(graphql[0] ?? {}).sort()).toEqual([
    'extensions',
    'operationName',
    'variables',
  ]);
  // PrimeNG inserta sus estilos al vuelo: si la CSP los bloqueara, la etiqueta no tendría fondo
  await expect(page.getByText('En construcción')).toBeVisible();
  await expect(page.locator('p-tag')).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  // Fuentes propias, sin CDN
  await expect.poll(() => page.evaluate(() => document.fonts.check('16px Inter'))).toBe(true);
  expect(errores).toEqual([]);
});

test('la CSP impide un script en línea', async ({ page }) => {
  await page.goto('/sesion-expirada');
  const ejecutado = await page.evaluate(() => {
    const script = document.createElement('script');
    script.textContent = 'document.body.dataset.inyectado = "si"';
    document.body.append(script);
    return document.body.dataset.inyectado ?? 'no';
  });
  expect(ejecutado).toBe('no');
});

test('sin violaciones de accesibilidad', async ({ page }) => {
  await simularIdp(page, {
    empresas: { 'Empresa Uno S.A.C.': ['empresa-owner'], 'Empresa Dos S.A.C.': ['vendedor'] },
    establecimientos: ['Tienda Centro', 'Almacén Norte'],
  });
  const sinViolaciones = async () => {
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(violations).toEqual([]);
  };
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '¿En qué empresa' })).toBeVisible();
  await sinViolaciones();
  await page.getByRole('button', { name: 'Empresa Uno' }).click();
  await expect(page.getByRole('heading', { name: '¿En qué establecimiento' })).toBeVisible();
  await sinViolaciones();
  await page.getByRole('button', { name: 'Almacén Norte' }).click();
  await expect(page.getByRole('heading', { name: 'Inicio' })).toBeVisible();
  await sinViolaciones();
  await page.goto('/perfil');
  await expect(page.getByRole('heading', { name: 'Tu cuenta' })).toBeVisible();
  await sinViolaciones();
});

test('config.json solo publica datos públicos', async ({ request }) => {
  const respuesta = await request.get('/config.json');
  expect(respuesta.headers()['cache-control']).toBe('no-cache');
  const datos = (await respuesta.json()) as Record<string, unknown>;
  expect(Object.keys(datos).sort()).toEqual(['idpClienteId', 'idpEmisor', 'primengLicencia']);
  expect(datos.idpClienteId).toBe('sisventas-spa');
});

test('cabeceras, caché y rutas', async ({ request }) => {
  const inicio = await request.get('/ventas/nueva'); // ruta de la SPA: index.html
  expect(inicio.status()).toBe(200);
  const cabeceras = inicio.headers();
  expect(cabeceras['content-security-policy']).toContain("script-src 'self';");
  expect(cabeceras['x-content-type-options']).toBe('nosniff');
  expect(cabeceras['permissions-policy']).toContain('camera=()');
  expect(cabeceras['referrer-policy']).toBe('strict-origin-when-cross-origin');
  expect(cabeceras['cache-control']).toBe('no-cache');

  const script = /src="(main-[^"]+\.js)"/.exec(await inicio.text())?.[1] ?? '';
  const js = await request.get(`/${script}`);
  expect(js.status()).toBe(200);
  expect(js.headers()['cache-control']).toContain('immutable');

  expect((await request.get('/chunk-VIEJO123.js')).status()).toBe(404);
});

test('las rutas de API sin servicio no devuelven la SPA', async ({ request }) => {
  for (const ruta of ['/api/no-existe', '/api', '/graphql', '/graphql/ws']) {
    expect((await request.get(ruta)).status(), ruta).toBe(404);
  }
});

test('el catálogo de componentes no llega a producción', async ({ page }) => {
  await simularIdp(page);
  await page.goto('/_ui');
  await expect(page.getByRole('heading', { name: 'Página no encontrada' })).toBeVisible();
});

test('una ruta desconocida muestra la página 404 con el menú', async ({ page }) => {
  await simularIdp(page);
  await page.goto('/no-existe');
  await expect(page.getByRole('heading', { name: 'Página no encontrada' })).toBeVisible();
  await page.getByRole('link', { name: 'Clientes' }).click();
  await expect(page.getByRole('heading', { name: 'Clientes' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Clientes' })).toHaveAttribute(
    'aria-current',
    'page',
  );
});
