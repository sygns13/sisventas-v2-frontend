import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { ButtonDirective } from 'primeng/button';
import { consultar } from '../../core/graphql/consulta';
import {
  Inventario_TransferenciasDocument,
  Inventario_TransferenciasQuery,
} from '../../graphql/inventario-transferencias.generated';
import { formatearCantidad } from '../../ui/cantidad.pipe';
import { ChipEstado } from '../../ui/chip-estado';
import { sumarDecimales } from '../../ui/decimal';
import { EncabezadoPagina } from '../../ui/encabezado-pagina';
import { FalloCarga } from '../../ui/fallo-carga';
import { fechaHora } from '../../ui/fechas';
import { Secciones } from '../../ui/secciones';
import { Celda, Columna, TablaPaginada } from '../../ui/tabla-paginada';
import { Almacenes } from './almacenes';
import { DialogoMovimiento } from './dialogo-movimiento';
import { alCambiarStock } from './en-vivo';
import { FiltroPeriodo, Periodo } from './filtro-periodo';
import { chipGuia, numeroGuia } from './presentacion';
import { SelectorAlmacen } from './selector-almacen';

type Transferencia = Inventario_TransferenciasQuery['transferencias']['items'][number];
type EstadoGuia = NonNullable<Transferencia['guia']>['estado'];

/** Transferencias de un almacén (07-inventario §7). PDF de la guía: con 11 (14 T12). */
@Component({
  selector: 'sv-transferencias',
  imports: [
    ButtonDirective,
    Celda,
    ChipEstado,
    DialogoMovimiento,
    EncabezadoPagina,
    FalloCarga,
    FiltroPeriodo,
    Secciones,
    SelectorAlmacen,
    TablaPaginada,
  ],
  templateUrl: './transferencias.html',
  styleUrl: './listado.scss',
  host: { class: 'sv-pagina' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Transferencias {
  protected readonly almacenes = inject(Almacenes);
  protected readonly fechaHora = fechaHora;
  protected readonly chipGuia = chipGuia;
  protected readonly numeroGuia = numeroGuia;
  protected readonly columnas: readonly Columna[] = [
    { clave: 'fecha', titulo: 'Fecha' },
    { clave: 'origen', titulo: 'Origen' },
    { clave: 'destino', titulo: 'Destino' },
    { clave: 'productos', titulo: 'Productos', ancho: '30%' },
    { clave: 'guia', titulo: 'Guía de remisión' },
  ];

  protected readonly periodo = new Periodo();
  protected readonly estadoGuia = signal<EstadoGuia | ''>('');
  private readonly filtros = computed(() => {
    const establecimientoId = this.almacenes.elegidoId();
    return establecimientoId && !this.periodo.error()
      ? {
          establecimientoId,
          desde: this.periodo.desde(),
          hasta: this.periodo.hasta(),
          estadoGuia: this.estadoGuia() || null,
        }
      : undefined;
  });
  protected readonly pagina = linkedSignal({ source: this.filtros, computation: () => 0 });
  protected readonly consulta = consultar(Inventario_TransferenciasDocument, () => {
    const filtros = this.filtros();
    return filtros && { ...filtros, pagina: this.pagina() };
  });
  /** El estado de la guía no llega en vivo (R639). */
  protected readonly hayPendientes = computed(() =>
    this.consulta.datos()?.transferencias.items.some(({ guia }) => guia?.estado === 'PENDIENTE'),
  );

  constructor() {
    alCambiarStock(this.almacenes.elegidoId, () => {
      this.consulta.recargar();
    });
  }

  protected resumen({ movimientos }: Transferencia): string {
    const ingresos = movimientos.filter(({ tipo }) => tipo === 'TRANSFERENCIA_INGRESO');
    const productos = new Map(ingresos.map(({ producto }) => [producto.id, producto.nombre]));
    const unidades = formatearCantidad(
      sumarDecimales(ingresos.map(({ cantidadBase }) => cantidadBase)),
    );
    const [unico] = productos.values();
    return productos.size === 1
      ? `${unico ?? ''} · ${unidades} und.`
      : `${productos.size} productos · ${unidades} unidades`;
  }
}
