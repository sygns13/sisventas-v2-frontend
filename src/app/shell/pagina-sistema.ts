import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonDirective } from 'primeng/button';

/** 403, 404, módulo no habilitado y sesión expirada: los textos vienen en `data` de cada ruta. */
@Component({
  selector: 'sv-pagina-sistema',
  imports: [RouterLink, ButtonDirective],
  template: `
    <section>
      @if (codigo()) {
        <span>{{ codigo() }}</span>
      }
      <h1>{{ titulo() }}</h1>
      <p>{{ mensaje() }}</p>
      <a pButton routerLink="/">{{ accion() ?? 'Ir a Inicio' }}</a>
    </section>
  `,
  styles: `
    section {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 16px;
      max-width: 560px;
      margin: 10vh auto 0;
      padding: 32px;
      border: 1px solid var(--sv-border);
      border-radius: var(--sv-radius);
      background: var(--sv-surface);
    }
    span {
      font-size: 13px;
      font-weight: 600;
      color: var(--sv-texto-3);
    }
    p {
      margin: 0;
      line-height: 1.5;
      color: var(--sv-texto-2);
    }
    a {
      text-decoration: none;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaginaSistema {
  readonly codigo = input<string>();
  readonly titulo = input.required<string>();
  readonly mensaje = input.required<string>();
  /** Sin valor por defecto en input(): el router asigna undefined si la ruta no lo trae. */
  readonly accion = input<string>();
}
