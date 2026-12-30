import { formatearDecimal, formatearImporte } from '../../ui/decimal';
import type { TipoChip } from '../../ui/chip-estado';
import type { Promociones_ListadoQuery } from '../../graphql/promociones.generated';

export type Promocion = Promociones_ListadoQuery['promociones'][number];
export type TipoPromocion = Promocion['tipo'];

/** `regla` según el tipo (contratos/esquemas/promociones). Llega como JSON. */
export interface Regla {
  readonly productoId?: string;
  readonly cantidadMinimaBase?: string;
  readonly productoBeneficiadoId?: string;
  readonly requiereProductos?: readonly string[];
  readonly requiereTodos?: boolean;
  readonly categoriaIds?: readonly string[];
  readonly marcaIds?: readonly string[];
  readonly productoIds?: readonly string[];
}

export const TIPOS: readonly { readonly valor: TipoPromocion; readonly etiqueta: string }[] = [
  { valor: 'VOLUMEN', etiqueta: 'Volumen: desde una cantidad de un producto' },
  { valor: 'COMBO', etiqueta: 'Combo: un producto, si el pedido incluye otros' },
  { valor: 'PRODUCTO', etiqueta: 'Productos' },
  { valor: 'CATEGORIA', etiqueta: 'Categorías' },
  { valor: 'MARCA', etiqueta: 'Marcas' },
];

export const ESTADOS: Record<Promocion['estado'], readonly [string, TipoChip]> = {
  ACTIVA: ['Activa', 'ok'],
  PROGRAMADA: ['Programada', 'proceso'],
  VENCIDA: ['Vencida', 'neutro'],
  PAUSADA: ['Pausada', 'advertencia'],
};

/** Lo que pide el pedido para que se aplique. La cantidad es en unidades base. */
export function condicion({ tipo, regla }: { tipo: TipoPromocion; regla: unknown }): string {
  const { cantidadMinimaBase = '', requiereProductos = [], requiereTodos } = regla as Regla;
  switch (tipo) {
    case 'VOLUMEN':
      return `${formatearDecimal(cantidadMinimaBase)} o más en el mismo pedido`;
    case 'COMBO':
      if (requiereProductos.length === 1) return 'el pedido incluye el otro producto del combo';
      return `el pedido incluye ${requiereTodos ? 'todos los' : 'alguno de los'} otros productos del combo`;
    default:
      return 'sin cantidad mínima';
  }
}

/** "−5 %" o "− S/ 2.00 por unidad base". */
export function textoBeneficio({ tipo, valor }: Promocion['beneficio']): string {
  return tipo === 'PORCENTAJE'
    ? `−${formatearDecimal(valor)} %`
    : `${formatearImporte(`-${valor}`)} por unidad base`;
}
