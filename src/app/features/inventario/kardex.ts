import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { consultar } from '../../core/graphql/consulta';
import { Permisos } from '../../core/sesion/permisos';
import {
  Inventario_KardexDocument,
  Inventario_KardexQuery,
} from '../../graphql/inventario-kardex.generated';
import { Campo } from '../../ui/campo';
import { CantidadPipe } from '../../ui/cantidad.pipe';
import { EncabezadoPagina } from '../../ui/encabezado-pagina';
import { FalloCarga } from '../../ui/fallo-carga';
import { fechaHora } from '../../ui/fechas';
import { ImportePipe } from '../../ui/importe.pipe';
import { Secciones } from '../../ui/secciones';
import { Opcion, Selector } from '../../ui/selector';
import { Celda, Columna, TablaPaginada } from '../../ui/tabla-paginada';
import { Opciones } from '../opciones';
import { Almacenes } from './almacenes';
import { alCambiarStock } from './en-vivo';
import { FiltroPeriodo, Periodo } from './filtro-periodo';
import { motivo, TIPO_MOVIMIENTO, TipoMovimiento } from './presentacion';
import { SelectorAlmacen } from './selector-almacen';

type Movimiento = Inventario_KardexQuery['movimientos']['items'][number];

/** Kardex de un almacén (07-inventario §7). Exportar a PDF y Excel: con 12 (14 T13). */
@Component({
  selector: 'sv-kardex',
  imports: [
    ReactiveFormsModule,
    Campo,
    CantidadPipe,
    Celda,
    EncabezadoPagina,
    FalloCarga,
    FiltroPeriodo,
    ImportePipe,
    Secciones,
    Selector,
    SelectorAlmacen,
    TablaPaginada,
  ],
  templateUrl: './kardex.html',
  styleUrl: './listado.scss',
  host: { class: 'sv-pagina' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Kardex {
  protected readonly almacenes = inject(Almacenes);
  protected readonly opciones = inject(Opciones);
  protected readonly tipos = Object.entries(TIPO_MOVIMIENTO);
  protected readonly nombreTipo = (tipo: TipoMovimiento) => TIPO_MOVIMIENTO[tipo];
  protected readonly fechaHora = fechaHora;
  protected readonly columnas: readonly Columna[] = [
    { clave: 'fecha', titulo: 'Fecha' },
    { clave: 'tipo', titulo: 'Movimiento', ancho: '24%' },
    { clave: 'producto', titulo: 'Producto', ancho: '30%' },
    { clave: 'cantidad', titulo: 'Cantidad', numerica: true },
    { clave: 'saldo', titulo: 'Saldo', numerica: true },
    ...(inject(Permisos).puede('inventario:costos')
      ? [{ clave: 'costo', titulo: 'Costo unitario', numerica: true }]
      : []),
  ];

  protected readonly periodo = new Periodo();
  protected readonly filtroProducto = new FormControl<Opcion | null>(null);
  private readonly producto = toSignal(this.filtroProducto.valueChanges, { initialValue: null });
  protected readonly tipo = signal<TipoMovimiento | ''>('');
  private readonly filtros = computed(() => {
    const establecimientoId = this.almacenes.elegidoId();
    const tipo = this.tipo();
    return establecimientoId && !this.periodo.error()
      ? {
          establecimientoId,
          productoId: this.producto()?.id ?? null,
          tipo: tipo ? [tipo] : null,
          desde: this.periodo.desde(),
          hasta: this.periodo.hasta(),
        }
      : undefined;
  });
  protected readonly pagina = linkedSignal({ source: this.filtros, computation: () => 0 });
  protected readonly consulta = consultar(Inventario_KardexDocument, () => {
    const filtros = this.filtros();
    return filtros && { ...filtros, pagina: this.pagina() };
  });

  constructor() {
    alCambiarStock(this.almacenes.elegidoId, () => {
      this.consulta.recargar();
    });
  }

  /** Número de la venta o compra, motivo y texto libre: lo que tenga el documento. */
  protected detalle({ documento, lote }: Movimiento): string {
    return [
      documento.referencia?.numero,
      motivo(documento.motivoCodigo),
      documento.motivo,
      lote && `lote ${lote.codigo}`,
    ]
      .filter(Boolean)
      .join(' · ');
  }
}
