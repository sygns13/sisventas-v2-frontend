import {
  ChangeDetectionStrategy,
  Component,
  computed,
  forwardRef,
  input,
  signal,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

export interface Local {
  readonly id: string;
  readonly nombre: string;
  readonly activo: boolean;
}

/** Establecimientos de una lista o una promoción: los activos y los ya asignados (R473). El control recibe sus ids. */
@Component({
  selector: 'sv-casillas-establecimientos',
  template: `
    <fieldset [disabled]="deshabilitado()">
      <legend>{{ etiqueta() }}</legend>
      @for (local of visibles(); track local.id) {
        <label class="sv-casilla">
          <input
            #casilla
            type="checkbox"
            [checked]="elegidos().includes(local.id)"
            (change)="marcar(local.id, casilla.checked)"
          />
          {{ local.nombre }}{{ local.activo ? '' : ' (inactivo)' }}
        </label>
      }
    </fieldset>
  `,
  styles: `
    fieldset {
      display: flex;
      flex-wrap: wrap;
      gap: 0 20px;
      margin: 0;
      padding: 0;
      border: 0;
    }
    legend {
      padding: 0;
      font-size: 13px;
      font-weight: 500;
      color: var(--sv-texto-2);
    }
  `,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => CasillasEstablecimientos),
      multi: true,
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CasillasEstablecimientos implements ControlValueAccessor {
  readonly etiqueta = input('Establecimientos');
  readonly locales = input<readonly Local[]>([]);
  protected readonly elegidos = signal<readonly string[]>([]);
  protected readonly deshabilitado = signal(false);
  protected readonly visibles = computed(() =>
    this.locales().filter(({ id, activo }) => activo || this.elegidos().includes(id)),
  );
  private avisarCambio: (ids: readonly string[]) => void = () => undefined;
  private avisarSalida: () => void = () => undefined;

  writeValue(ids: readonly string[] | null): void {
    this.elegidos.set(ids ?? []);
  }

  registerOnChange(aviso: (ids: readonly string[]) => void): void {
    this.avisarCambio = aviso;
  }

  registerOnTouched(aviso: () => void): void {
    this.avisarSalida = aviso;
  }

  setDisabledState(deshabilitado: boolean): void {
    this.deshabilitado.set(deshabilitado);
  }

  protected marcar(id: string, marcado: boolean): void {
    this.elegidos.update((ids) => (marcado ? [...ids, id] : ids.filter((otro) => otro !== id)));
    this.avisarCambio(this.elegidos());
    this.avisarSalida();
  }
}
