import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonDirective } from 'primeng/button';
import { Contexto } from '../../core/contexto/contexto';
import { consultar } from '../../core/graphql/consulta';
import { Permisos } from '../../core/sesion/permisos';
import { Catalogo_ListadoDocument, Catalogo_ListadoQuery } from '../../graphql/catalogo.generated';
import { Buscador } from '../../ui/buscador';
import { CantidadPipe } from '../../ui/cantidad.pipe';
import { ChipEstado } from '../../ui/chip-estado';
import { EncabezadoPagina } from '../../ui/encabezado-pagina';
import { FalloCarga } from '../../ui/fallo-carga';
import { ImportePipe } from '../../ui/importe.pipe';
import { Secciones } from '../../ui/secciones';
import { Celda, Columna, TablaPaginada } from '../../ui/tabla-paginada';
import { ACTIVO, Estado } from '../filtros';
import { SECCIONES_CATALOGO } from './secciones';

type Fila = Catalogo_ListadoQuery['productos']['items'][number];

/** Catálogo (04-catalogo §7): listado y detalle del producto elegido. Con Inventario, su stock en el establecimiento en uso. */
@Component({
  selector: 'sv-catalogo',
  imports: [
    RouterLink,
    ButtonDirective,
    Buscador,
    CantidadPipe,
    Celda,
    ChipEstado,
    EncabezadoPagina,
    FalloCarga,
    ImportePipe,
    Secciones,
    TablaPaginada,
  ],
  templateUrl: './catalogo.html',
  styleUrl: './catalogo.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Catalogo {
  private readonly contexto = inject(Contexto);
  protected readonly puedeEditar = inject(Permisos).puede('catalogo:editar');
  protected readonly secciones = SECCIONES_CATALOGO;
  /** Con el módulo apagado no se muestra stock (R640), y sin establecimiento no se sabe cuál. */
  protected readonly almacenId = computed(() =>
    this.contexto.tieneModulo('inventario') ? this.contexto.establecimiento()?.id : undefined,
  );
  protected readonly verInventario =
    this.contexto.tieneModulo('inventario') && inject(Permisos).puede('inventario:leer');
  protected readonly columnas = computed<readonly Columna[]>(() => [
    { clave: 'producto', titulo: 'Producto', ancho: '40%' },
    { clave: 'categoria', titulo: 'Categoría' },
    { clave: 'unidad', titulo: 'Unidad' },
    { clave: 'precio', titulo: 'Precio lista', numerica: true },
    ...(this.almacenId() ? [{ clave: 'stock', titulo: 'Stock', numerica: true }] : []),
  ]);

  protected readonly busqueda = signal('');
  protected readonly categoria = signal('');
  protected readonly estado = signal<Estado>('activos');
  protected readonly pagina = linkedSignal({
    source: () => [this.busqueda(), this.categoria(), this.estado()],
    computation: () => 0,
  });
  protected readonly consulta = consultar(Catalogo_ListadoDocument, () => ({
    buscar: this.busqueda() || null,
    categoriaId: this.categoria() || null,
    activo: ACTIVO[this.estado()],
    establecimientoId: this.contexto.establecimiento()?.id ?? null,
    almacenId: this.almacenId() ?? '',
    conStock: !!this.almacenId(),
    pagina: this.pagina(),
  }));
  protected readonly filas = computed(() => this.consulta.datos()?.productos.items ?? []);

  private readonly elegidoId = signal<string | null>(null);
  /** Sin elegir, o si el elegido ya no está en la página, el primero. */
  protected readonly elegido = computed<Fila | undefined>(
    () => this.filas().find(({ id }) => id === this.elegidoId()) ?? this.filas()[0],
  );

  protected elegir(fila: Fila): void {
    this.elegidoId.set(fila.id);
  }

  /** El precio como está en su lista: con o sin impuestos (`incluyeImpuesto`). */
  protected precioLista({ unidadBase: { precio } }: Fila): string | undefined {
    return precio?.lista.incluyeImpuesto ? precio.precioConImpuesto : precio?.valorUnitario;
  }
}
