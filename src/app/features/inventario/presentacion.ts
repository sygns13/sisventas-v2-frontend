import type {
  Inventario_HoyQuery,
  Inventario_ListadoQuery,
} from '../../graphql/inventario.generated';
import type { Inventario_KardexQuery } from '../../graphql/inventario-kardex.generated';
import type { Inventario_LotesQuery } from '../../graphql/inventario-lotes.generated';
import type { Inventario_TransferenciasQuery } from '../../graphql/inventario-transferencias.generated';
import { formatearCantidad } from '../../ui/cantidad.pipe';
import type { TipoChip } from '../../ui/chip-estado';
import { sumarDecimales } from '../../ui/decimal';

export type EstadoStock = Inventario_ListadoQuery['inventario']['items'][number]['estado'];
export type Situacion = Inventario_LotesQuery['lotes']['items'][number]['situacion'];
export type Documento = Inventario_HoyQuery['movimientosHoy']['items'][number];
export type TipoMovimiento = Inventario_KardexQuery['movimientos']['items'][number]['tipo'];
type Guia = Inventario_TransferenciasQuery['transferencias']['items'][number]['guia'];

export interface Chip {
  readonly texto: string;
  readonly tipo: TipoChip;
}

export const ESTADO_STOCK: Record<EstadoStock, Chip> = {
  OK: { texto: 'OK', tipo: 'ok' },
  BAJO: { texto: 'Stock bajo', tipo: 'advertencia' },
  AGOTADO: { texto: 'Agotado', tipo: 'error' },
};

export const SITUACION: Record<Situacion, Chip> = {
  VIGENTE: { texto: 'Vigente', tipo: 'ok' },
  POR_VENCER: { texto: 'Por vencer', tipo: 'advertencia' },
  VENCIDO: { texto: 'Vencido', tipo: 'error' },
};

const ESTADO_GUIA: Record<NonNullable<Guia>['estado'], Chip> = {
  PENDIENTE: { texto: 'Pendiente', tipo: 'proceso' },
  ACEPTADA: { texto: 'Aceptada', tipo: 'ok' },
  RECHAZADA: { texto: 'Rechazada', tipo: 'error' },
};

export const chipGuia = (guia: Guia): Chip =>
  guia ? ESTADO_GUIA[guia.estado] : { texto: 'Sin guía', tipo: 'neutro' };

/** "T001-00000012", como en el documento. */
export const numeroGuia = (guia: Guia): string =>
  guia?.serie && guia.numero ? `${guia.serie}-${guia.numero.padStart(8, '0')}` : '';

export const TIPO_MOVIMIENTO: Record<TipoMovimiento, string> = {
  SALIDA_VENTA: 'Venta',
  INGRESO_COMPRA: 'Compra',
  RETIRO: 'Retiro',
  INGRESO_LIBRE: 'Ingreso libre',
  AJUSTE: 'Ajuste por conteo',
  TRANSFERENCIA_SALIDA: 'Transferencia, salida',
  TRANSFERENCIA_INGRESO: 'Transferencia, ingreso',
  REVERSION_VENTA: 'Anulación de venta',
  REVERSION_COMPRA: 'Reversión de compra',
  INICIAL: 'Saldo inicial',
  FALTANTE_VENTA: 'Faltante de venta',
};

/** Catálogo fijo de motivos (R597). */
export const MOTIVOS = {
  RETIRO: {
    MERMA: 'Merma',
    VENCIMIENTO: 'Vencimiento',
    CONSUMO_INTERNO: 'Consumo interno',
    DONACION: 'Donación',
    PERDIDA: 'Pérdida',
    OTRO: 'Otro',
  },
  INGRESO_LIBRE: {
    STOCK_INICIAL: 'Stock inicial',
    DEVOLUCION: 'Devolución',
    BONIFICACION: 'Bonificación',
    OTRO: 'Otro',
  },
  AJUSTE: { CONTEO: 'Conteo', CORRECCION: 'Corrección', OTRO: 'Otro' },
} as const;

const NOMBRE_MOTIVO: Readonly<Record<string, string>> = {
  ...MOTIVOS.RETIRO,
  ...MOTIVOS.INGRESO_LIBRE,
  ...MOTIVOS.AJUSTE,
};
export const motivo = (codigo: string | null | undefined): string =>
  codigo ? (NOMBRE_MOTIVO[codigo] ?? codigo) : '';

/** "Salida · venta F001-00000412", visto desde ese almacén. */
export function tituloDocumento(d: Documento, almacenId: string): string {
  const con = (texto: string, dato?: string | null) => (dato ? `${texto} ${dato}` : texto);
  const razon = motivo(d.motivoCodigo).toLowerCase();
  switch (d.tipo) {
    case 'VENTA':
      return con('Salida · venta', d.referencia?.numero);
    case 'COMPRA':
      return con('Ingreso · compra', d.referencia?.numero);
    case 'REVERSION':
      return d.movimientos[0]?.tipo === 'REVERSION_COMPRA'
        ? con('Salida · reversión de compra', d.referencia?.numero)
        : con('Ingreso · venta anulada', d.referencia?.numero);
    case 'RETIRO':
      return `Salida · ${razon || 'retiro'}`;
    case 'INGRESO_LIBRE':
      return `Ingreso · ${razon || 'ingreso libre'}`;
    case 'AJUSTE':
      return `Ajuste · ${razon || 'conteo'}`;
    case 'INICIAL':
      return 'Saldo inicial';
    case 'TRANSFERENCIA':
      return d.establecimiento.id === almacenId
        ? con('Salida · transferencia a', d.establecimientoDestino?.nombre)
        : con('Ingreso · transferencia de', d.establecimiento.nombre);
  }
}

/** "4 productos · 21 unidades"; con uno solo, su nombre y la cantidad con signo. En unidades base. */
export function resumenDocumento({ movimientos }: Documento, almacenId: string): string {
  // Una transferencia trae los dos lados, y un faltante no mueve el stock (R605)
  const propios = movimientos.filter(
    (m) => m.establecimiento.id === almacenId && m.tipo !== 'FALTANTE_VENTA',
  );
  const productos = new Map(propios.map(({ producto }) => [producto.id, producto.nombre]));
  const total = sumarDecimales(propios.map(({ cantidadBase }) => cantidadBase));
  const [unico] = productos.values();
  if (unico === undefined) return 'Sin diferencias';
  if (productos.size === 1) return `${unico} · ${formatearCantidad(total, true)} und.`;
  const conSigno = new Set(propios.map(({ cantidadBase }) => cantidadBase.startsWith('-')));
  // Un conteo puede sumar en un producto y restar en otro: su total no dice nada
  return conSigno.size > 1
    ? `${productos.size} productos`
    : `${productos.size} productos · ${formatearCantidad(total.replace('-', ''))} unidades`;
}
