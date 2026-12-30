import { NgTemplateOutlet } from '@angular/common';
import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  contentChildren,
  Directive,
  inject,
  input,
  model,
  TemplateRef,
} from '@angular/core';
import { ButtonDirective } from 'primeng/button';

export interface Columna {
  readonly clave: string;
  readonly titulo: string;
  readonly ancho?: string;
  /** Alinea a la derecha importes y cantidades. */
  readonly numerica?: boolean;
}

/** Contenido de una columna: `<ng-template svCelda="estado" let-fila>…</ng-template>`. */
@Directive({ selector: 'ng-template[svCelda]' })
export class Celda {
  readonly svCelda = input.required<string>();
  readonly plantilla = inject<TemplateRef<{ $implicit: unknown }>>(TemplateRef);
}

/** Listado paginado por el servidor (`pagina` desde 0, `tamano` y `total`, como en GraphQL). */
@Component({
  selector: 'sv-tabla-paginada',
  imports: [NgTemplateOutlet, ButtonDirective],
  templateUrl: './tabla-paginada.html',
  styleUrl: './tabla-paginada.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TablaPaginada<T extends object> {
  /** Nombre accesible de la tabla. */
  readonly etiqueta = input.required<string>();
  readonly columnas = input.required<readonly Columna[]>();
  readonly filas = input.required<readonly T[]>();
  /** Sin total no hay paginación: `filas` es el listado completo. */
  readonly total = input(0);
  readonly pagina = model(0);
  readonly tamano = input(20);
  readonly cargando = input(false, { transform: booleanAttribute });
  readonly vacio = input('No hay resultados.');

  private readonly celdas = contentChildren(Celda);
  protected readonly plantillas = computed(
    () => new Map(this.celdas().map((c) => [c.svCelda(), c.plantilla])),
  );
  protected readonly esUltima = computed(() => (this.pagina() + 1) * this.tamano() >= this.total());
  protected readonly rango = computed(() => {
    const desde = this.pagina() * this.tamano();
    const hasta = Math.min(desde + this.tamano(), this.total());
    return `${desde + 1}–${hasta} de ${this.total()}`;
  });

  protected valor(fila: T, clave: string): unknown {
    return (fila as Record<string, unknown>)[clave];
  }
}
