import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonDirective } from 'primeng/button';
import { firstValueFrom } from 'rxjs';
import { ConteoInicialService } from '@api/inventario/conteo-inicial/conteo-inicial.service';
import { consultar } from '../../core/graphql/consulta';
import { Comando } from '../../core/http/comando';
import {
  Inventario_ConteoDocument,
  Inventario_ConteoQuery,
} from '../../graphql/inventario-conteo.generated';
import { ChipEstado } from '../../ui/chip-estado';
import { DialogoFormulario } from '../../ui/dialogo-formulario';
import { EncabezadoPagina } from '../../ui/encabezado-pagina';
import { FalloCarga } from '../../ui/fallo-carga';
import { fechaHora } from '../../ui/fechas';
import { ResumenProblema } from '../../ui/resumen-problema';
import { Secciones } from '../../ui/secciones';
import { Celda, Columna, TablaPaginada } from '../../ui/tabla-paginada';
import { Almacenes } from './almacenes';
import { DialogoMovimiento } from './dialogo-movimiento';

type Avance = NonNullable<Inventario_ConteoQuery['conteoInicial']>['establecimientos'][number];

/** Cuántos productos con aviso se abren a la vez para recontar. */
const LOTE = 20;
const MOTIVO: Record<Avance['avisos'][number]['motivo'], string> = {
  SIN_CONTAR: 'Tiene stock que nadie contó',
  MOVIDO_TRAS_CONTEO: 'Se movió después de contarlo',
};

/** Conteo inicial al reactivar Inventario (H-INV-09): avance por establecimiento, avisos y cierre. */
@Component({
  selector: 'sv-conteo-inicial',
  imports: [
    RouterLink,
    ButtonDirective,
    Celda,
    ChipEstado,
    DialogoFormulario,
    DialogoMovimiento,
    EncabezadoPagina,
    FalloCarga,
    ResumenProblema,
    Secciones,
    TablaPaginada,
  ],
  templateUrl: './conteo-inicial.html',
  styleUrl: './listado.scss',
  host: { class: 'sv-pagina' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConteoInicial {
  private readonly api = inject(ConteoInicialService);
  protected readonly almacenes = inject(Almacenes);
  protected readonly motivo = MOTIVO;
  protected readonly fechaHora = fechaHora;
  protected readonly lote = LOTE;
  protected readonly columnas = computed<readonly Columna[]>(() => [
    { clave: 'establecimiento', titulo: 'Establecimiento', ancho: '34%' },
    { clave: 'contados', titulo: 'Contados', numerica: true },
    { clave: 'porContar', titulo: 'Por contar', numerica: true },
    { clave: 'estado', titulo: 'Estado' },
    ...(this.almacenes.puedeMover()
      ? [{ clave: 'acciones', titulo: 'Acciones', numerica: true }]
      : []),
  ]);
  protected readonly consulta = consultar(Inventario_ConteoDocument, () => ({}));
  protected readonly avances = computed(
    () => this.consulta.datos()?.conteoInicial?.establecimientos ?? [],
  );
  protected readonly conAvisos = computed(() =>
    this.avances().filter(({ totalAvisos }) => totalAvisos > 0),
  );

  /** Sin avance, pero con el conteo en curso: no se pudo leer (error parcial). */
  protected readonly fallo = computed(
    () =>
      this.consulta.fallo() ||
      (!!this.consulta.datos() &&
        !this.consulta.datos()?.conteoInicial &&
        !this.consulta.cargando() &&
        this.almacenes.inicializando()),
  );

  protected readonly cierre = new Comando();
  /** Cierre que la API no hizo porque hay productos por revisar (R641). */
  protected readonly porConfirmar = signal<{ readonly id: string; readonly total: number } | null>(
    null,
  );

  protected recontar({ establecimiento, avisos }: Avance, dialogo: DialogoMovimiento): void {
    const productos = new Map(
      avisos.map(({ producto: { id, nombre, codigo } }) => [id, { id, nombre, detalle: codigo }]),
    );
    dialogo.abrir({
      tipo: 'AJUSTE',
      almacenId: establecimiento.id,
      inicial: true,
      productos: [...productos.values()].slice(0, LOTE),
    });
  }

  protected async finalizar(id: string, aceptarAvisos = false): Promise<void> {
    await this.cierre.ejecutar(() =>
      firstValueFrom(this.api.cerrarConteoInicial(id, { aceptarAvisos })),
    );
    const total = this.cierre.rechazo()?.problema.totalAvisos;
    if (total) this.cierre.rechazo.set(null);
    this.porConfirmar.set(total ? { id, total } : null);
    // Con el último cierre, el inventario pasa a ACTIVO
    this.consulta.recargar();
    this.almacenes.recargar();
  }
}
