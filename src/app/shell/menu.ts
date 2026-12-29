import { Modulo } from '../core/contexto/contexto';

export interface ItemMenu {
  readonly etiqueta: string;
  readonly ruta: string;
  /** Permiso que lo muestra (02-identidad §5.1); el mismo protege su ruta. */
  readonly permiso: string;
  readonly modulo?: Modulo;
}

export interface GrupoMenu {
  readonly etiqueta?: string;
  readonly items: readonly ItemMenu[];
}

export const MENU: readonly GrupoMenu[] = [
  {
    etiqueta: 'Operación',
    items: [
      { etiqueta: 'Nueva venta', ruta: '/ventas/nueva', permiso: 'ventas:emitir' },
      { etiqueta: 'Ventas', ruta: '/ventas', permiso: 'ventas:leer' },
      { etiqueta: 'Cotizaciones', ruta: '/ventas/cotizaciones', permiso: 'ventas:cotizar' },
      {
        etiqueta: 'Comprobantes SUNAT',
        ruta: '/facturacion',
        permiso: 'facturacion:ver',
        modulo: 'facturacionElectronica',
      },
      { etiqueta: 'Mi caja', ruta: '/caja', permiso: 'caja:operar', modulo: 'caja' },
    ],
  },
  {
    etiqueta: 'Gestión',
    items: [
      { etiqueta: 'Catálogo', ruta: '/catalogo', permiso: 'catalogo:leer' },
      { etiqueta: 'Clientes', ruta: '/clientes', permiso: 'clientes:leer' },
      {
        etiqueta: 'Inventario',
        ruta: '/inventario',
        permiso: 'inventario:leer',
        modulo: 'inventario',
      },
      { etiqueta: 'Precios y promociones', ruta: '/precios', permiso: 'precios:leer' },
      { etiqueta: 'Compras', ruta: '/compras', permiso: 'compras:leer', modulo: 'compras' },
    ],
  },
  {
    etiqueta: 'Análisis',
    items: [{ etiqueta: 'Reportes', ruta: '/reportes', permiso: 'reportes:ver' }],
  },
  {
    items: [
      { etiqueta: 'Configuración', ruta: '/configuracion', permiso: 'organizacion:configurar' },
    ],
  },
];

/** Ítems con permiso y módulo encendido (H-FE-02); un grupo vacío no aparece. */
export function menuVisible(
  puede: (permiso: string) => boolean,
  tieneModulo: (modulo: Modulo) => boolean,
): GrupoMenu[] {
  return MENU.map((grupo) => ({
    ...grupo,
    items: grupo.items.filter(
      ({ permiso, modulo }) => puede(permiso) && (!modulo || tieneModulo(modulo)),
    ),
  })).filter(({ items }) => items.length > 0);
}

/** Ruta del menú que corresponde a la URL: la más larga que la contiene (/ventas/8 → /ventas). */
export function rutaActiva(url: string, menu = MENU): string | undefined {
  const camino = url.split(/[?#]/)[0] ?? '';
  return menu
    .flatMap((grupo) => grupo.items)
    .map((item) => item.ruta)
    .filter((ruta) => camino === ruta || camino.startsWith(`${ruta}/`))
    .sort((a, b) => b.length - a.length)[0];
}
