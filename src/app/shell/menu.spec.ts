import { rutaActiva } from './menu';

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
