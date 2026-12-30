import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Problema } from './problema';

/** Aviso de un comando rechazado (RFC 9457). Los errores con campo van en su `sv-campo`; aquí, los sueltos. */
@Component({
  selector: 'sv-resumen-problema',
  template: `
    @if (problema(); as p) {
      <div role="alert">
        <strong>{{ p.title ?? 'No se pudo completar la operación' }}</strong>
        @if (p.detail) {
          <p>{{ p.detail }}</p>
        }
        @if (sueltos().length > 0) {
          <ul>
            @for (mensaje of sueltos(); track $index) {
              <li>{{ mensaje }}</li>
            }
          </ul>
        }
      </div>
    }
  `,
  styles: `
    /* Vacío no deja un hueco entre lo que tiene a los lados */
    :host:not(:has(*)) {
      display: none;
    }
    div {
      padding: 12px 16px;
      border: 1px solid #f1b5ae;
      border-radius: var(--sv-radius-control);
      background: #fdf3f2;
      color: var(--sv-peligro);
      font-size: 14px;
      line-height: 1.5;
    }
    p,
    ul {
      margin: 4px 0 0;
    }
    ul {
      padding-left: 20px;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResumenProblema {
  readonly problema = input<Problema | null>(null);
  readonly sueltos = input<readonly string[]>([]);
}
