import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ImportePipe } from './importe.pipe';

export interface LineaTotal {
  readonly etiqueta: string;
  /** Texto decimal; un descuento va en negativo. */
  readonly importe: string;
  readonly descuento?: boolean;
}

/** Totales de un comprobante. Las acciones (cobrar, emitir…) van como contenido. */
@Component({
  selector: 'sv-tarjeta-totales',
  imports: [ImportePipe],
  template: `
    <header>
      <h2>{{ titulo() }}</h2>
      <span>{{ subtitulo() }}</span>
    </header>
    <dl>
      @for (linea of lineas(); track linea.etiqueta) {
        <dt>{{ linea.etiqueta }}</dt>
        <dd [class.descuento]="linea.descuento">{{ linea.importe | svImporte }}</dd>
      }
    </dl>
    <p>
      <span>Total</span> <strong>{{ total() | svImporte }}</strong>
    </p>
    <ng-content />
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 16px;
      padding: 24px;
      border: 1px solid var(--sv-border);
      border-radius: var(--sv-radius);
      background: var(--sv-surface);
      font-size: 14px;
      font-variant-numeric: tabular-nums;
    }
    header,
    p {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 12px;
    }
    header span {
      font-size: 13px;
      color: var(--sv-texto-3);
    }
    dl {
      display: grid;
      grid-template-columns: 1fr auto;
      gap: 10px 16px;
      margin: 0;
    }
    dt {
      color: var(--sv-texto-3);
    }
    dd {
      margin: 0;
      text-align: right;
    }
    .descuento {
      color: var(--sv-chip-descuento-fg);
    }
    p {
      margin: 0;
      padding-top: 14px;
      border-top: 1px solid var(--sv-border-suave);
      font-size: 15px;
      font-weight: 600;
    }
    strong {
      font-family: var(--sv-font-titulo);
      font-size: 32px;
      font-weight: 700;
      letter-spacing: -0.02em;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TarjetaTotales {
  readonly titulo = input.required<string>();
  readonly subtitulo = input('');
  readonly lineas = input.required<readonly LineaTotal[]>();
  readonly total = input.required<string | null>();
}
