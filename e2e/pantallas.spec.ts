import { existsSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, Page, test } from '@playwright/test';
import { Opciones, simularIdp } from './idp-simulado';

// Pantallas con los datos del diseño (FE-NF4), sobre el build de desarrollo y sin servidor, como ui.spec.ts.

const BUILD = join(import.meta.dirname, '../tmp/ui/browser');

async function abrir(
  page: Page,
  ruta: string,
  titulo: string,
  roles = ['empresa-owner'],
  opciones: Opciones = {},
) {
  await page.route('**/*', (peticion) => {
    const archivo = join(BUILD, new URL(peticion.request().url()).pathname);
    const existe = /\.\w+$/.test(archivo) && existsSync(archivo);
    return peticion.fulfill({ path: existe ? archivo : join(BUILD, 'index.html') });
  });
  await simularIdp(page, { empresas: { 'Empresa Demo S.A.C.': roles }, ...opciones });
  // El día del diseño: las fechas por defecto y los periodos no dependen de cuándo se corre
  await page.clock.install({ time: new Date('2026-12-22T15:00:00-05:00') });
  await page.setViewportSize({ width: 1440, height: 1300 });
  await page.goto(ruta);
  await expect(page.getByRole('heading', { level: 1, name: titulo })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

async function sinViolaciones(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(violations).toEqual([]);
}

async function comprobar(page: Page, captura: string) {
  await expect(page.locator('main')).toHaveScreenshot(`${captura}.png`);
  await sinViolaciones(page);
}

test('Catálogo: listado, filtros y detalle', async ({ page }) => {
  await abrir(page, '/catalogo', 'Catálogo');
  const detalle = page.getByRole('complementary');
  await expect(detalle).toContainText('Volumen, 10 cajas');
  await comprobar(page, 'catalogo');
  await expect(detalle.getByRole('link', { name: 'Ver en inventario' })).toHaveAttribute(
    'href',
    '/inventario?buscar=PAP-A4-75',
  );

  await page.getByRole('button', { name: 'Silla ergonómica' }).click();
  await expect(detalle).toContainText('S/ 459.02');
  await page.getByRole('combobox', { name: 'Categoría' }).selectOption('Papelería');
  await expect(page.getByRole('row')).toHaveCount(3);
  await page.getByRole('searchbox', { name: 'Buscar' }).fill('cuaderno');
  await expect(page.getByRole('row')).toHaveCount(2);
});

test('Producto: sus tres pestañas', async ({ page }) => {
  await abrir(page, '/catalogo/productos/01938f00-0000-7000-8000-a00000000000', 'Papel bond');
  await comprobar(page, 'producto-datos');
  await page.getByRole('tab', { name: 'Unidades de venta' }).click();
  await comprobar(page, 'producto-unidades');
  await page.getByRole('tab', { name: 'Precio' }).click();
  await expect(page.getByRole('tabpanel')).toContainText('calculado con el factor');
  await comprobar(page, 'producto-precio');
});

test('Producto nuevo: al guardar sin datos, lleva al primer error', async ({ page }) => {
  await abrir(page, '/catalogo/productos/nuevo', 'Nuevo producto');
  await page.getByRole('tab', { name: 'Precio' }).click();
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByRole('textbox', { name: 'Código', exact: true })).toHaveAttribute(
    'aria-invalid',
    'true',
  );
});

test('Unidades de medida y su diálogo', async ({ page }) => {
  await abrir(page, '/catalogo/unidades', 'Unidades de medida');
  await expect(page.getByRole('row')).toHaveCount(3);
  await page.getByRole('button', { name: 'Caja', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveScreenshot('maestro-dialogo.png');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await comprobar(page, 'maestro');
});

test('Precios y promociones: listado, simulador y diálogo', async ({ page }) => {
  await abrir(page, '/precios', 'Precios y promociones');
  await page.getByRole('combobox', { name: 'Producto', exact: true }).fill('papel');
  await page.getByRole('option', { name: 'Papel bond' }).click();
  const cantidad = page.getByRole('textbox', { name: 'Cantidad', exact: true });
  await cantidad.fill('9');
  const simulador = page.getByRole('complementary');
  await expect(simulador).toContainText('No cumple. Se aplica si: 10 o más');
  await page.getByRole('button', { name: 'Sumar una unidad' }).click();
  await expect(simulador).toContainText('Cumple: 10 o más');
  await expect(simulador).toContainText('S/ 1,031.32');
  await simulador.getByRole('heading').click();
  await comprobar(page, 'precios');

  await page.getByRole('button', { name: 'Combo oficina' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Editar promoción' });
  await expect(dialogo).toContainText('Tóner láser negro');
  await expect(dialogo).toHaveScreenshot('promocion-dialogo.png');
  // El diálogo enfoca su primer control al terminar de abrirse: cerraría la lista
  await expect(dialogo.getByRole('textbox', { name: 'Nombre' })).toBeFocused();
  await dialogo.getByRole('combobox', { name: 'Si el pedido incluye' }).fill('lapicero');
  await page.getByRole('option', { name: 'Lapicero gel' }).click();
  await expect(dialogo.getByRole('list', { name: 'Elegidos' }).getByRole('listitem')).toHaveCount(
    2,
  );
  await expect(dialogo.getByRole('checkbox', { name: 'Exigir todos' })).toBeVisible();
  await expect(page.getByRole('listbox')).toBeHidden();
  await sinViolaciones(page);
  await dialogo.getByRole('button', { name: 'Quitar Lapicero' }).click();
  await expect(dialogo.getByRole('list', { name: 'Elegidos' }).getByRole('listitem')).toHaveCount(
    1,
  );
});

test('Listas de precios y sus precios', async ({ page }) => {
  await abrir(page, '/precios/listas', 'Listas de precios');
  await comprobar(page, 'listas');
  await page.getByRole('link', { name: 'Lista general' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Lista general' })).toBeVisible();
  const precio = page.getByRole('textbox', { name: 'Precio de Silla' });
  await precio.fill('400');
  await expect(page.getByText('Sin guardar: 1')).toBeVisible();
  await comprobar(page, 'lista-precios');
});

test('Descuento manual', async ({ page }) => {
  await abrir(page, '/precios/descuento', 'Descuento manual');
  await expect(page.getByRole('textbox', { name: 'Vendedor' })).toHaveValue('10');
  await comprobar(page, 'descuento');
});

test('Clientes: listado, detalle y diálogo con la consulta a SUNAT', async ({ page }) => {
  await abrir(page, '/clientes', 'Clientes');
  const detalle = page.getByRole('complementary');
  await expect(detalle).toContainText('S/ 6,460.00');
  await comprobar(page, 'clientes');

  await page.getByRole('button', { name: 'Inversiones Pacífico' }).click();
  await expect(detalle).toContainText('Línea de S/ 5,000.00 bloqueada mientras figure');
  await comprobar(page, 'clientes-no-habido');
  await page.getByRole('button', { name: 'Juan Pérez' }).click();
  await expect(detalle).toContainText('Persona natural');
  await expect(page.getByRole('button', { name: 'Actualizar condición' })).toHaveCount(0);

  await page.route('**/api/clientes/contribuyentes/*', (ruta) =>
    ruta.fulfill({
      json: {
        ruc: '20131312955',
        razonSocial: 'COMERCIAL LOS ANDES S.A.C.',
        direccion: 'AV. GRAU 123',
        ubigeo: '150101',
        condicionSunat: 'HABIDO',
        estadoContribuyente: 'ACTIVO',
        consultadoEn: '2026-12-22T15:04:05Z',
      },
    }),
  );
  await page.getByRole('button', { name: 'Nuevo cliente' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Nuevo cliente' });
  const numero = dialogo.getByRole('textbox', { name: 'Número' });
  await numero.fill('20131312954');
  await dialogo.getByRole('button', { name: 'Consultar SUNAT' }).click();
  await expect(numero).toHaveAccessibleDescription('El RUC no es válido.');
  await numero.fill('20131312955');
  await dialogo.getByRole('button', { name: 'Consultar SUNAT' }).click();
  await expect(dialogo.getByRole('status')).toHaveText('En SUNAT: Activo · Habido');
  await expect(dialogo.getByRole('textbox', { name: 'Nombre' })).toHaveValue(/LOS ANDES/);
  await dialogo.getByRole('combobox', { name: 'Registrar a mano' }).selectOption('No habido');
  await expect(dialogo.getByRole('textbox', { name: 'Estado' })).toBeVisible();
  await expect(dialogo).toHaveScreenshot('cliente-dialogo.png');
  await sinViolaciones(page);
});

test('un vendedor registra clientes, pero no ve el crédito en el diálogo', async ({ page }) => {
  await abrir(page, '/clientes', 'Clientes', ['vendedor']);
  await page.getByRole('button', { name: 'Editar datos' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Editar cliente' });
  await expect(dialogo.getByRole('textbox', { name: 'Nombre' })).toHaveValue(/Andina/);
  await expect(dialogo.getByText('Línea de crédito')).toHaveCount(0);
});

test('un vendedor consulta, pero no edita', async ({ page }) => {
  await abrir(page, '/precios', 'Precios y promociones', ['vendedor']);
  await expect(page.getByRole('cell', { name: 'Combo oficina' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Nueva promoción' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Combo oficina' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Catálogo' }).click();
  await page.getByRole('link', { name: 'Ver producto' }).click();
  await expect(page.getByRole('textbox', { name: 'Nombre' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Guardar' })).toHaveCount(0);
});

const ALMACENES: Opciones = {
  establecimientos: ['Central · Lima'],
  otros: [{ nombre: 'Tienda Centro' }, { nombre: 'Depósito Sur', activo: false }],
};
const abrirInventario = (page: Page, ruta: string, titulo: string, opciones: Opciones = {}) =>
  abrir(page, `/inventario${ruta}`, titulo, ['empresa-owner'], { ...ALMACENES, ...opciones });

test('Inventario: stock, filtros y movimientos de hoy, que se releen con cada aviso', async ({
  page,
}) => {
  let avisar: (() => void) | undefined;
  await page.routeWebSocket('**/graphql/ws', (ws) => {
    ws.onMessage((texto) => {
      const { type, id } = JSON.parse(String(texto)) as { type: string; id?: string };
      if (type === 'connection_init') ws.send(JSON.stringify({ type: 'connection_ack' }));
      if (type !== 'subscribe') return;
      const data = {
        stockActualizado: { __typename: 'StockEstablecimiento', establecimientoId: 'l0' },
      };
      avisar = () => {
        ws.send(JSON.stringify({ id, type: 'next', payload: { data } }));
      };
    });
  });
  await abrirInventario(page, '', 'Inventario');
  await expect(page.getByRole('row')).toHaveCount(8);
  await expect(page.getByRole('complementary')).toContainText('4 productos · 21 unidades');
  await comprobar(page, 'inventario');

  await page.getByRole('button', { name: 'Stock bajo' }).click();
  await expect(page.getByRole('row')).toHaveCount(3);
  await page.getByRole('button', { name: 'Todos' }).click();
  await page.getByRole('searchbox', { name: 'Buscar' }).fill('silla');
  await expect(page.getByRole('row')).toHaveCount(2);

  // Varios avisos seguidos: una sola lectura de cada consulta
  await expect.poll(() => avisar).toBeDefined();
  let lecturas = 0;
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url().endsWith('/graphql')) lecturas++;
  });
  for (let i = 0; i < 5; i++) avisar?.();
  await expect.poll(() => lecturas).toBe(2);
  await page.waitForTimeout(1000);
  expect(lecturas).toBe(2);
});

test('Registrar movimiento: ingreso con lote nuevo y transferencia con guía', async ({ page }) => {
  await abrirInventario(page, '', 'Inventario');
  await page.getByRole('button', { name: 'Registrar movimiento' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Registrar movimiento' });
  // El diálogo enfoca su primer control al terminar de abrirse
  await expect(dialogo.getByRole('combobox', { name: 'Tipo' })).toBeFocused();
  await dialogo.getByRole('combobox', { name: 'Tipo' }).selectOption('Ingreso libre');
  await dialogo.getByRole('combobox', { name: 'Motivo' }).selectOption('Bonificación');
  const elegir = async (producto: string) => {
    await dialogo.getByRole('combobox', { name: 'Producto' }).fill(producto);
    const opcion = page.getByRole('option', { name: producto });
    await opcion.click();
    await expect(opcion).toBeHidden();
  };
  await elegir('Tóner');
  await expect(dialogo).toContainText('Disponible: 11 und');
  await dialogo.getByRole('combobox', { name: 'Lote' }).selectOption('Lote nuevo');
  await dialogo.getByRole('textbox', { name: 'Código del lote' }).fill('TN-2026-12');
  await dialogo.getByRole('textbox', { name: 'Cantidad' }).fill('6');
  await dialogo.getByLabel('Vence').fill('2028-12-31');
  await expect(dialogo).toHaveScreenshot('movimiento-ingreso.png');
  await sinViolaciones(page);

  await dialogo.getByRole('combobox', { name: 'Tipo' }).selectOption('Transferencia');
  // Un vencido o sin stock no se transfiere
  await expect(dialogo.getByRole('combobox', { name: 'Lote' }).getByRole('option')).toHaveText([
    'Automático, por orden de salida',
    'TN-2026-01 · vence 15/01/2027',
    'TN-2026-07 · vence 31/07/2028',
  ]);
  const destino = dialogo.getByRole('combobox', { name: 'Destino' });
  await expect(destino.getByRole('option')).toHaveText([
    'Elige el destino',
    'Tienda Centro',
    'Depósito Sur (Inactivo)',
  ]);
  await destino.selectOption('Tienda Centro');
  await dialogo.getByRole('checkbox', { name: 'Emitir guía' }).check();
  await dialogo.getByRole('textbox', { name: 'Peso bruto' }).fill('12.5');
  await expect(dialogo.getByRole('combobox', { name: 'Documento' })).toHaveValue('1');
  await expect(dialogo).toHaveScreenshot('movimiento-transferencia.png');
  await sinViolaciones(page);
});

test('Lotes: filtros, orden de salida y edición', async ({ page }) => {
  await abrirInventario(page, '/lotes', 'Lotes');
  await expect(page.getByRole('row')).toHaveCount(5);
  await comprobar(page, 'lotes');
  await page.getByRole('combobox', { name: 'Vencimiento' }).selectOption('Vencidos');
  await expect(page.getByRole('row')).toHaveCount(2);
  await page.getByRole('button', { name: 'Ordenar los lotes' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Orden de salida' });
  await dialogo.getByRole('button', { name: 'Subir TN-2026-09' }).click();
  await expect(dialogo.getByRole('listitem').nth(2)).toContainText('TN-2026-09');
  await expect(dialogo).toHaveScreenshot('lotes-orden.png');
  await sinViolaciones(page);
});

test('Kardex: movimientos con su saldo; el costo, solo con permiso', async ({ page }) => {
  await abrirInventario(page, '/kardex', 'Kardex');
  await expect(page.getByRole('row')).toHaveCount(8);
  await comprobar(page, 'kardex');
  await page.getByLabel('Desde').fill('2025-12-01');
  await expect(page.getByRole('alert')).toHaveText('El rango máximo es de un año.');
});

test('un vendedor ve el stock y el kardex, sin costos ni movimientos', async ({ page }) => {
  await abrir(page, '/inventario', 'Inventario', ['vendedor'], ALMACENES);
  await expect(page.getByRole('row')).toHaveCount(8);
  await expect(page.getByRole('button', { name: 'Registrar movimiento' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Kardex' }).click();
  await expect(page.getByRole('columnheader', { name: 'Saldo' })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Costo unitario' })).toHaveCount(0);
});

test('Transferencias y el estado de su guía', async ({ page }) => {
  await abrirInventario(page, '/transferencias', 'Transferencias');
  await expect(page.getByRole('row')).toHaveCount(5);
  await comprobar(page, 'transferencias');
});

test('Conteo inicial: avance, recuento y cierre con avisos', async ({ page }) => {
  await abrirInventario(page, '', 'Inventario', { estadoInventario: 'INICIALIZANDO' });
  await page.route('**/api/inventario/conteo-inicial/*/cerrar', (ruta) =>
    ruta.fulfill({
      status: 409,
      contentType: 'application/problem+json',
      json: { title: 'Conteo por revisar', status: 409, avisos: [], totalAvisos: 2 },
    }),
  );
  await page.getByRole('link', { name: 'Ver el avance' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Conteo inicial' })).toBeVisible();
  await expect(page.getByRole('row')).toHaveCount(3);
  await comprobar(page, 'conteo-inicial');
  await page.getByRole('button', { name: 'Contar estos productos' }).click();
  const conteo = page.getByRole('dialog', { name: 'Contar productos' });
  await expect(conteo.getByRole('group')).toHaveCount(2);
  await expect(conteo).toContainText('En el sistema: 24 und');
  await page.keyboard.press('Escape');
  await expect(conteo).toBeHidden();
  await page.getByRole('button', { name: 'Finalizar conteo de Central' }).click();
  await expect(page.getByRole('dialog', { name: 'Hay productos por revisar' })).toContainText(
    'Quedan 2 por contar',
  );
});
