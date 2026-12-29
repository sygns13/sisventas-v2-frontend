import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { InputText } from 'primeng/inputtext';
import { debounce, Subject, timer } from 'rxjs';

const ESPERA_MS = 300;
let siguiente = 0;

/**
 * Búsqueda de un listado: avisa al dejar de escribir o con Enter. Para volver a la primera página al buscar:
 * `pagina = linkedSignal({ source: this.busqueda, computation: () => 0 })`.
 */
@Component({
  selector: 'sv-buscador',
  imports: [InputText],
  template: `
    <label [attr.for]="id">{{ etiqueta() }}</label>
    <input
      #campo
      pInputText
      type="search"
      [id]="id"
      [value]="busqueda()"
      [placeholder]="ejemplo()"
      (input)="escrito.next({ texto: campo.value, ya: false })"
      (keydown.enter)="escrito.next({ texto: campo.value, ya: true })"
    />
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
    input {
      width: 280px;
      max-width: 100%;
      box-sizing: border-box;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Buscador {
  readonly etiqueta = input('Buscar');
  readonly ejemplo = input('');
  readonly busqueda = model('');

  protected readonly id = `sv-buscador-${siguiente++}`;
  protected readonly escrito = new Subject<{ texto: string; ya: boolean }>();

  constructor() {
    this.escrito
      .pipe(
        debounce(({ ya }) => timer(ya ? 0 : ESPERA_MS)),
        takeUntilDestroyed(),
      )
      .subscribe(({ texto }) => {
        this.busqueda.set(texto.trim());
      });
  }
}
