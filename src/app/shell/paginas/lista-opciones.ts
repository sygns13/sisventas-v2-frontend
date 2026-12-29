import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

export interface Opcion {
  readonly id: string;
  readonly nombre: string;
  readonly detalle?: string;
}

/** Página completa para elegir una opción antes de entrar: empresa o establecimiento. */
@Component({
  selector: 'sv-lista-opciones',
  template: `
    <main>
      <h1>{{ titulo() }}</h1>
      <p>{{ mensaje() }}</p>
      @if (opciones().length > 0) {
        <ul>
          @for (opcion of opciones(); track opcion.id) {
            <li>
              <button type="button" (click)="elegida.emit(opcion.id)">
                <strong>{{ opcion.nombre }}</strong>
                @if (opcion.detalle) {
                  <span>{{ opcion.detalle }}</span>
                }
              </button>
            </li>
          }
        </ul>
      }
      <div><ng-content /></div>
    </main>
  `,
  styles: `
    main {
      display: flex;
      flex-direction: column;
      gap: 16px;
      max-width: 480px;
      margin: 10vh auto 0;
      padding: 32px;
      border: 1px solid var(--sv-border);
      border-radius: var(--sv-radius);
      background: var(--sv-surface);
    }
    h1 {
      font-size: 24px;
    }
    p {
      margin: 0;
      line-height: 1.5;
      color: var(--sv-texto-2);
    }
    ul {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li button {
      display: flex;
      flex-direction: column;
      gap: 4px;
      width: 100%;
      min-height: 44px;
      padding: 14px 16px;
      border: 1px solid var(--sv-border-campo);
      border-radius: var(--sv-radius-control);
      background: var(--sv-surface);
      color: var(--sv-texto);
      font-size: 15px;
      text-align: left;
      cursor: pointer;
    }
    li button:hover {
      border-color: var(--sv-primary);
      background: var(--sv-primary-suave);
    }
    li span {
      font-size: 13px;
      color: var(--sv-texto-3);
    }
    div {
      display: flex;
      gap: 12px;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ListaOpciones {
  readonly titulo = input.required<string>();
  readonly mensaje = input.required<string>();
  readonly opciones = input.required<readonly Opcion[]>();
  readonly elegida = output<string>();
}
