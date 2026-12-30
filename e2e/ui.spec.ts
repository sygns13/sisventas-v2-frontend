import { existsSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, Page, test } from '@playwright/test';
import { simularIdp } from './idp-simulado';

const BUILD = join(import.meta.dirname, '../tmp/ui/browser');

test.beforeEach(async ({ page }) => {
  // Sin servidor: cada petición se responde con el build de desarrollo, igual en Windows, el contenedor y la CI
  await page.route('**/*', (ruta) => {
    const archivo = join(BUILD, new URL(ruta.request().url()).pathname);
    const existe = /\.\w+$/.test(archivo) && existsSync(archivo);
    return ruta.fulfill({ path: existe ? archivo : join(BUILD, 'index.html') });
  });
  await simularIdp(page);
});

async function abrir(page: Page, ruta = '/_ui', alto = 1800): Promise<void> {
  // Alto: toda la página cabe y el aviso de licencia de PrimeUI (el build no lleva clave) no tapa nada
  await page.setViewportSize({ width: 1280, height: alto });
  await page.goto(ruta);
  await expect(page.locator('h1').first()).toBeVisible(); // ya de vuelta del login
  await page.evaluate(() => document.fonts.ready);
}

async function sinViolaciones(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(violations).toEqual([]);
}

for (const seccion of ['chips', 'tabla', 'campos', 'selectores', 'totales']) {
  test(`visual: ${seccion}`, async ({ page }) => {
    await abrir(page);
    await expect(page.locator(`[data-prueba="${seccion}"]`)).toHaveScreenshot(`${seccion}.png`);
  });
}

test('visual: shell con establecimiento', async ({ page }) => {
  await abrir(page);
  await page.getByRole('link', { name: 'Reportes' }).click(); // aún en construcción
  await expect(page.getByRole('heading', { name: 'Reportes' })).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.mouse.move(700, 500);
  // Sin la esquina del aviso de licencia de PrimeUI: usa la fuente del sistema, distinta en la CI
  await expect(page.getByRole('navigation', { name: 'Módulos' })).toHaveScreenshot(
    'shell-menu.png',
  );
  await expect(page).toHaveScreenshot('shell-contenido.png', {
    clip: { x: 236, y: 0, width: 1044, height: 800 },
  });
  await sinViolaciones(page);
});

for (const [ruta, titulo] of [
  ['/sin-permiso', 'No tienes permiso para ver esta página'],
  ['/no-existe', 'Página no encontrada'],
  ['/modulo-no-habilitado', 'Módulo no habilitado'],
  ['/sesion-expirada', 'Tu sesión expiró'],
] as const) {
  test(`página de sistema ${ruta}`, async ({ page }) => {
    await abrir(page, ruta, 900);
    await expect(page.getByRole('heading', { name: titulo })).toBeVisible();
    await expect(page.locator('sv-pagina-sistema')).toHaveScreenshot(`sistema${ruta}.png`);
    await sinViolaciones(page);
  });
}

test('axe y contraste de los bordes de campos (1.4.11, que axe no mide)', async ({ page }) => {
  await abrir(page);
  await sinViolaciones(page);
  const contrastes = await page.getByRole('textbox', { name: 'RUC' }).evaluate((campo) => {
    const luz = (color: string) => {
      const [r = 0, g = 0, b = 0] = (color.match(/[\d.]+/g) ?? []).map((n) => {
        const c = Number(n) / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const borde = luz(getComputedStyle(campo).borderTopColor);
    // Sobre la superficie blanca y sobre el fondo de página
    return [1, luz(getComputedStyle(document.body).backgroundColor)].map(
      (fondo) => (fondo + 0.05) / (borde + 0.05),
    );
  });
  for (const contraste of contrastes) expect(contraste).toBeGreaterThanOrEqual(3);
});

test('campos numéricos: lo visible es lo que se envía y el vuelto nunca es NaN (N2 a N5)', async ({
  page,
}) => {
  await abrir(page);
  const recibido = page.getByRole('textbox', { name: 'Importe recibido' });
  const vuelto = page.locator('output');

  await recibido.fill('2500');
  await expect(vuelto).toHaveText('S/ 83.12');
  await recibido.blur();
  await expect(recibido).toHaveValue('2,500.00');
  await recibido.focus();
  await expect(recibido).toHaveValue('2500.00');

  for (const [texto, error] of [
    ['25a', 'Escribe solo números'],
    ['1,50', 'Usa el punto'],
    ['12.345', 'Máximo 2 decimales'],
    ['-5', 'No puede ser negativo'],
    ['1e3', 'Escribe solo números'],
  ] as const) {
    await recibido.fill(texto);
    await expect(recibido).toHaveValue(texto);
    await expect(recibido).toHaveAttribute('aria-invalid', 'true');
    await expect(recibido).toHaveAccessibleDescription(new RegExp(error));
    await expect(vuelto).toHaveText('—');
  }
});

test('un 422 enlaza el error con su campo y resume los demás', async ({ page }) => {
  await abrir(page);
  await page.getByRole('button', { name: 'Simular 422' }).click();
  const ruc = page.getByRole('textbox', { name: 'RUC' });
  await expect(ruc).toHaveAccessibleDescription(/Ya existe un cliente con este RUC/);
  await expect(ruc).toHaveCSS('border-top-color', 'rgb(155, 28, 28)');
  await expect(page.locator('[data-prueba="campos"]').getByRole('alert')).toContainText(
    'La línea de crédito está bloqueada.',
  );
  await expect(page.locator('[data-prueba="campos"]')).toHaveScreenshot('campos-422.png');
  await sinViolaciones(page);
  await ruc.fill('20600000001');
  await expect(ruc).toHaveAttribute('aria-invalid', 'false');
});

test('el diálogo exige el motivo y se maneja con el teclado', async ({ page }) => {
  await abrir(page, '/_ui', 1000);
  await page.getByRole('button', { name: 'Anular venta' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Anular F001-00000412' });
  await expect(dialogo).toBeVisible();
  await dialogo.getByRole('button', { name: 'Anular' }).click();
  await expect(dialogo.getByText('Este dato es obligatorio.')).toBeVisible();
  await expect(dialogo).toHaveScreenshot('dialogo.png');
  await sinViolaciones(page);

  await dialogo.getByRole('textbox', { name: 'Motivo' }).fill(' Error en el RUC ');
  await dialogo.getByRole('button', { name: 'Anular' }).click();
  await expect(dialogo).toBeHidden();
  await expect(page.locator('[data-prueba="motivo"]')).toHaveText('Error en el RUC');

  await page.getByRole('button', { name: 'Anular venta' }).click();
  await expect(dialogo.getByRole('textbox', { name: 'Motivo' })).toHaveValue('');
  await page.keyboard.press('Escape');
  await expect(dialogo).toBeHidden();
});

test('selector: uno o varios, con el teclado, y diálogo de formulario', async ({ page }) => {
  await abrir(page);
  const uno = page.getByRole('combobox', { name: 'Producto', exact: true });
  await uno.fill('pap');
  await expect(page.getByRole('option', { name: 'Papel bond' })).toBeVisible();
  await uno.press('ArrowDown');
  await uno.press('Enter');
  await expect(uno).toHaveValue('Papel bond A4 75 g');
  // Un texto que no es una opción no queda como valor
  await uno.fill('');
  await uno.pressSequentially('nada');
  await uno.press('Tab'); // antes de que llegue la búsqueda
  await expect(uno).toHaveValue('');
  await expect(uno).toHaveAttribute('aria-invalid', 'true');
  await expect(uno).toHaveAttribute('aria-expanded', 'false');
  await page.getByRole('button', { name: 'Ver opciones' }).first().click();
  await expect(page.getByRole('option', { name: 'Papel bond' })).toBeVisible();
  await uno.press('Escape');
  // Al cerrarse la lista, el foco vuelve a su campo: antes de eso, se lo quitaría al siguiente
  await expect(page.getByRole('option', { name: 'Papel bond' })).toBeHidden();

  const elegidos = page.getByRole('list', { name: 'Elegidos' }).getByRole('listitem');
  const varios = page.getByRole('combobox', { name: 'Productos del combo' });
  for (const [texto, cantidad] of [
    ['Silla ergonómica', 2],
    ['Tóner láser', 2], // repetido
  ] as const) {
    await varios.pressSequentially(texto); // fill() emite un `change` que nadie provoca al escribir
    const opcion = page.getByRole('option', { name: texto });
    await opcion.click();
    await expect(opcion).toBeHidden();
    await expect(varios).toHaveValue('');
    await expect(elegidos).toHaveCount(cantidad);
  }
  await page.getByRole('button', { name: 'Quitar Tóner' }).click();
  await expect(elegidos).toHaveText([/Silla/]);
  await sinViolaciones(page);

  await page.getByRole('button', { name: 'Nueva marca' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Nueva marca' });
  await dialogo.getByRole('textbox').press('Enter');
  await expect(dialogo).toBeHidden();
});

test('alta rápida de cliente: si el documento ya existe, ofrece usar ese cliente', async ({
  page,
}) => {
  await abrir(page);
  await page.route('**/api/clientes/clientes', (ruta) =>
    ruta.fulfill({
      status: 422,
      contentType: 'application/problem+json',
      json: {
        title: 'Datos inválidos',
        status: 422,
        detail: 'Revise los campos marcados.',
        errors: { numeroDocumento: ['Ya existe un cliente con ese documento.'] },
        clienteId: 'c42',
      },
    }),
  );
  await page.getByRole('button', { name: 'Alta rápida de cliente' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Nuevo cliente' });
  await dialogo.getByRole('combobox', { name: 'Tipo de documento' }).selectOption('DNI');
  await dialogo.getByRole('textbox', { name: 'Número' }).fill('40000001');
  await dialogo.getByRole('textbox', { name: 'Nombre' }).fill('Juan Pérez');
  await dialogo.getByRole('button', { name: 'Registrar' }).click();
  await expect(dialogo.getByRole('alert')).toBeVisible();
  await expect(dialogo).toHaveScreenshot('alta-cliente.png');
  await sinViolaciones(page);
  await dialogo.getByRole('button', { name: 'Usar el cliente existente' }).click();
  await expect(dialogo).toBeHidden();
  await expect(page.locator('[data-prueba="cliente"]')).toHaveText('c42');
});

test('la tabla pagina y buscar vuelve a la primera página', async ({ page }) => {
  await abrir(page);
  const paginas = page.getByRole('navigation', { name: 'Páginas de Productos' });
  await expect(paginas).toContainText('1–3 de 4');
  await paginas.getByRole('button', { name: 'Siguiente' }).click();
  await expect(paginas).toContainText('4–4 de 4');
  await expect(paginas.getByRole('button', { name: 'Siguiente' })).toBeDisabled();
  await page.getByRole('searchbox', { name: 'Buscar' }).fill('láser');
  await expect(paginas).toContainText('1–1 de 1');
  await expect(page.getByRole('cell', { name: 'Tóner láser negro' })).toBeVisible();
  await page.getByRole('searchbox', { name: 'Buscar' }).fill('nada');
  await expect(page.getByRole('cell', { name: 'No hay resultados.' })).toBeVisible();
});

test('selector: la búsqueda de un texto ya borrado no pisa "Ver opciones"', async ({ page }) => {
  await abrir(page);
  const campo = page.getByRole('combobox', { name: 'Producto', exact: true });
  const ver = page.getByRole('button', { name: 'Ver opciones' }).first();
  await campo.pressSequentially('nada');
  // Todo en el mismo turno: salir, y abrir la lista antes de los 250 ms de espera de la búsqueda
  await campo.evaluate((input: HTMLInputElement) => {
    input.value = '';
    input.blur();
  });
  await ver.click();
  await page.waitForTimeout(600); // más que la espera y la respuesta de la búsqueda descartada
  await expect(page.getByRole('option', { name: 'Papel bond' })).toBeVisible();
});
