import MATRIZ from '@contratos/permisos/roles.v1.json';
import { MENU, menuVisible, rutaActiva } from './menu';

it.each([
  ['/ventas/nueva', '/ventas/nueva'],
  ['/ventas/cotizaciones?pagina=2', '/ventas/cotizaciones'],
  ['/ventas/8', '/ventas'],
  ['/clientes#x', '/clientes'],
  ['/ventasx', undefined],
  ['/', undefined],
])('%s marca %s', (url, ruta) => {
  expect(rutaActiva(url)).toBe(ruta);
});

const permisos: Record<string, readonly string[]> = MATRIZ;
const visibles = (rol: string, apagado?: string) =>
  menuVisible(
    (permiso) => permisos[rol]?.includes(permiso) ?? false,
    (modulo) => modulo !== apagado,
  ).flatMap(({ items }) => items.map(({ etiqueta }) => etiqueta));

it('cada permiso del menú existe en la matriz', () => {
  for (const { permiso } of MENU.flatMap(({ items }) => items)) {
    expect(MATRIZ['empresa-owner'], permiso).toContain(permiso);
  }
});

// 02-identidad §5.1, escrito aparte de la matriz: un permiso cambiado por otro también falla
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

it.each([
  ['empresa-owner', []],
  ['empresa-admin', []],
  ['cajero', ['Configuración']],
  ['vendedor', ['Mi caja', 'Compras', 'Reportes', 'Configuración']],
  ['reportes-lectura', ['Nueva venta', 'Cotizaciones', 'Mi caja', 'Compras', 'Configuración']],
  ['almacenero', [...TODO.slice(0, 5), 'Configuración']],
  ['desconocido', TODO],
])('%s no ve %j (P-FE-21)', (rol, ausentes) => {
  expect(visibles(rol)).toEqual(TODO.filter((item) => !ausentes.includes(item)));
});

it('un módulo apagado quita sus ítems', () => {
  const quitados = MENU.flatMap(({ items }) => items).filter(({ modulo }) => modulo === 'caja');
  expect(quitados.length).toBeGreaterThan(0);
  expect(visibles('empresa-owner', 'caja')).toHaveLength(12 - quitados.length);
});
