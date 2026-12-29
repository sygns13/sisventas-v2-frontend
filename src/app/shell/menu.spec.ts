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

it.each([
  ['empresa-owner', 12],
  ['empresa-admin', 12],
  ['cajero', 11],
  ['vendedor', 8],
  ['reportes-lectura', 7],
  ['almacenero', 6],
  ['desconocido', 0],
])('%s ve %i ítems (P-FE-21)', (rol, total) => {
  expect(visibles(rol)).toHaveLength(total);
});

it('un módulo apagado quita sus ítems', () => {
  const quitados = MENU.flatMap(({ items }) => items).filter(({ modulo }) => modulo === 'caja');
  expect(quitados.length).toBeGreaterThan(0);
  expect(visibles('empresa-owner', 'caja')).toHaveLength(12 - quitados.length);
});
