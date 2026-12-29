import {
  afterRenderEffect,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  contentChild,
  ElementRef,
  inject,
  input,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { NgControl } from '@angular/forms';
import { map, startWith, switchMap } from 'rxjs';
import { mensajesDeError } from './validadores';

let siguiente = 0;

/**
 * Etiqueta, ayuda y errores de un control:
 * `<sv-campo etiqueta="RUC"><input pInputText [formControl]="ruc" /></sv-campo>`.
 * Enlaza la etiqueta y los errores con el input proyectado (id, aria-describedby, aria-invalid).
 */
@Component({
  selector: 'sv-campo',
  template: `
    <label [attr.for]="id"
      >{{ etiqueta() }}
      @if (opcional()) {
        <span class="tenue">(opcional)</span>
      }
    </label>
    <ng-content />
    @if (ayuda()) {
      <span class="tenue" [id]="id + '-ayuda'">{{ ayuda() }}</span>
    }
    <span class="error" [id]="id + '-error'" aria-live="polite">{{ errores().join(' ') }}</span>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    label {
      font-size: 13px;
      font-weight: 500;
      color: var(--sv-texto-2);
    }
    .tenue {
      font-size: 12px;
      font-weight: 400;
      color: var(--sv-texto-3);
    }
    .error {
      font-size: 12px;
      font-weight: 500;
      color: var(--sv-peligro);
    }
    .error:empty {
      display: none;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Campo {
  readonly etiqueta = input.required<string>();
  readonly ayuda = input<string>();
  readonly opcional = input(false, { transform: booleanAttribute });

  protected readonly id = `sv-campo-${siguiente++}`;
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly ngControl = contentChild.required(NgControl);

  /** Un número mal escrito se avisa al teclear; lo demás, al salir del campo. */
  protected readonly errores = toSignal(
    toObservable(this.ngControl).pipe(
      switchMap(({ control }) =>
        control
          ? control.events.pipe(
              startWith(null),
              map(() =>
                control.touched || control.hasError('numerico')
                  ? mensajesDeError(control.errors)
                  : [],
              ),
            )
          : [[]],
      ),
    ),
    { initialValue: [] as string[] },
  );

  private readonly descripcion = computed(() =>
    [this.ayuda() ? `${this.id}-ayuda` : '', this.errores().length > 0 ? `${this.id}-error` : '']
      .filter(Boolean)
      .join(' '),
  );

  constructor() {
    afterRenderEffect(() => {
      const entrada = this.elemento.nativeElement.querySelector('input, textarea, select');
      if (!entrada) return;
      entrada.id = this.id;
      entrada.setAttribute('aria-describedby', this.descripcion());
      entrada.setAttribute('aria-invalid', String(this.errores().length > 0));
    });
  }
}
