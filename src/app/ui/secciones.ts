import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

export interface Seccion {
  readonly etiqueta: string;
  readonly ruta: string;
}

/** Pantallas hermanas de un área, debajo del encabezado. Son enlaces, no pestañas ARIA: cada una tiene su URL. */
@Component({
  selector: 'sv-secciones',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <nav [attr.aria-label]="etiqueta()">
      @for (seccion of secciones(); track seccion.ruta) {
        <a
          [routerLink]="seccion.ruta"
          routerLinkActive="activa"
          ariaCurrentWhenActive="page"
          [routerLinkActiveOptions]="{ exact: true }"
          >{{ seccion.etiqueta }}</a
        >
      }
    </nav>
  `,
  styles: `
    nav {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 24px;
      border-bottom: 1px solid var(--sv-border);
    }
    a {
      padding: 10px 0;
      border-bottom: 2px solid transparent;
      margin-bottom: -1px;
      font-size: 14px;
      font-weight: 500;
      color: var(--sv-texto-3);
      text-decoration: none;
    }
    a:hover {
      color: var(--sv-texto);
    }
    .activa {
      border-color: var(--sv-primary);
      color: var(--sv-primary);
      font-weight: 600;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Secciones {
  readonly etiqueta = input.required<string>();
  readonly secciones = input.required<readonly Seccion[]>();
}
