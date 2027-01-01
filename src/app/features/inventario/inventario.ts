import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonDirective } from 'primeng/button';
import { consultar } from '../../core/graphql/consulta';
import {
  Inventario_HoyDocument,
  Inventario_ListadoDocument,
} from '../../graphql/inventario.generated';
import { Buscador } from '../../ui/buscador';
import { CantidadPipe } from '../../ui/cantidad.pipe';
import { ChipEstado } from '../../ui/chip-estado';
import { EncabezadoPagina } from '../../ui/encabezado-pagina';
import { FalloCarga } from '../../ui/fallo-carga';
import { horaEnLima } from '../../ui/fechas';
import { Secciones } from '../../ui/secciones';
import { Celda, Columna, TablaPaginada } from '../../ui/tabla-paginada';
import { Almacenes } from './almacenes';
import { DialogoMovimiento } from './dialogo-movimiento';
import { alCambiarStock } from './en-vivo';
import { ESTADO_STOCK, EstadoStock, resumenDocumento, tituloDocumento } from './presentacion';
import { SelectorAlmacen } from './selector-almacen';

/** Inventario (07-inventario §7): stock por producto de un almacén y sus movimientos de hoy, en vivo. */
@Component({
  selector: 'sv-inventario',
  imports: [
    RouterLink,
    ButtonDirective,
    Buscador,
    CantidadPipe,
    Celda,
    ChipEstado,
    DialogoMovimiento,
    EncabezadoPagina,
    FalloCarga,
    Secciones,
    SelectorAlmacen,
    TablaPaginada,
  ],
  templateUrl: './inventario.html',
  styleUrl: './inventario.scss',
  host: { class: 'sv-pagina' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Inventario {
  /** De la URL: "Ver en inventario" del Catálogo. */
  readonly buscar = input<string>();

  protected readonly almacenes = inject(Almacenes);
  protected readonly columnas: readonly Columna[] = [
    { clave: 'producto', titulo: 'Producto', ancho: '44%' },
    { clave: 'disponible', titulo: 'Disponible', numerica: true },
    { clave: 'reservado', titulo: 'Reservado', numerica: true },
    { clave: 'minimo', titulo: 'Mínimo', numerica: true },
    { clave: 'estado', titulo: 'Estado' },
  ];
  protected readonly chip = (estado: EstadoStock) => ESTADO_STOCK[estado];
  protected readonly hora = horaEnLima;
  protected readonly titulo = tituloDocumento;
  protected readonly resumen = resumenDocumento;

  protected readonly busqueda = linkedSignal(() => this.buscar() ?? '');
  protected readonly categoria = signal('');
  protected readonly marca = signal('');
  protected readonly estado = signal<EstadoStock | null>(null);
  protected readonly pagina = linkedSignal({
    source: () => [
      this.almacenes.elegidoId(),
      this.busqueda(),
      this.categoria(),
      this.marca(),
      this.estado(),
    ],
    computation: () => 0,
  });
  protected readonly consulta = consultar(Inventario_ListadoDocument, () => {
    const establecimientoId = this.almacenes.elegidoId();
    return establecimientoId
      ? {
          establecimientoId,
          estado: this.estado(),
          categoriaId: this.categoria() || null,
          marcaId: this.marca() || null,
          buscar: this.busqueda() || null,
          pagina: this.pagina(),
        }
      : undefined;
  });
  protected readonly hoy = consultar(Inventario_HoyDocument, () => {
    const establecimientoId = this.almacenes.elegidoId();
    return establecimientoId ? { establecimientoId } : undefined;
  });
  protected readonly filtros = computed(() => {
    const conteos = this.consulta.datos()?.conteosPorEstado;
    return [
      { etiqueta: 'Todos', estado: null, cuenta: conteos?.todos },
      { etiqueta: 'Stock bajo', estado: 'BAJO', cuenta: conteos?.bajo },
      { etiqueta: 'Agotados', estado: 'AGOTADO', cuenta: conteos?.agotado },
    ] as const;
  });

  constructor() {
    alCambiarStock(this.almacenes.elegidoId, () => {
      this.recargar();
    });
  }

  protected recargar(): void {
    this.consulta.recargar();
    this.hoy.recargar();
  }
}
