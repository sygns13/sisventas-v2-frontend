import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Área, título (h1) y acciones de una pantalla; las acciones van como contenido. */
@Component({
  selector: 'sv-encabezado-pagina',
  template: `
    <div>
      @if (area()) {
        <span>{{ area() }}</span>
      }
      <h1>{{ titulo() }}</h1>
    </div>
    <ng-content />
  `,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      justify-content: space-between;
      gap: 16px;
    }
    div {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    span {
      font-size: 13px;
      color: var(--sv-texto-3);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EncabezadoPagina {
  readonly area = input('');
  readonly titulo = input.required<string>();
}
