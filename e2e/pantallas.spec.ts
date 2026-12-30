import { existsSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, Page, test } from '@playwright/test';
import { simularIdp } from './idp-simulado';

// Pantallas con los datos del diseño (FE-NF4), sobre el build de desarrollo y sin servidor, como ui.spec.ts.

const BUILD = join(import.meta.dirname, '../tmp/ui/browser');

async function abrir(page: Page, ruta: string, titulo: string, roles = ['empresa-owner']) {
  await page.route('**/*', (peticion) => {
    const archivo = join(BUILD, new URL(peticion.request().url()).pathname);
    const existe = /\.\w+$/.test(archivo) && existsSync(archivo);
    return peticion.fulfill({ path: existe ? archivo : join(BUILD, 'index.html') });
  });
  await simularIdp(page, { empresas: { 'Empresa Demo S.A.C.': roles } });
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
  await expect(detalle).toContainText('Volumen ≥ 10 cajas');
  await comprobar(page, 'catalogo');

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
