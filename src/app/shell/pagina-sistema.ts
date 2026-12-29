import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonDirective } from 'primeng/button';
import { Navegador } from '../core/navegador';
import { Permisos } from '../core/sesion/permisos';
import { Sesion } from '../core/sesion/sesion';

export type AccionSistema = 'ingresar' | 'reintentar' | 'modulos';

/** 403, 404, módulo no habilitado, sesión expirada y empresa no disponible: los textos vienen en `data` de cada ruta. */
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
      <div>
        @switch (accion()) {
          @case ('ingresar') {
            <!-- Carga completa: el arranque lleva a Keycloak -->
            <a pButton href="/">Ingresar</a>
          }
          @case ('reintentar') {
            <button pButton type="button" (click)="navegador.recargar()">Reintentar</button>
            <button pButton type="button" severity="secondary" (click)="sesion.salir()">
              Cerrar sesión
            </button>
          }
          @default {
            <a pButton routerLink="/">Ir a Inicio</a>
          }
        }
        @if (accion() === 'modulos' && permisos.puede('organizacion:configurar')) {
          <a pButton severity="secondary" routerLink="/configuracion/modulos">Ver módulos</a>
        }
      </div>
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
    div {
      display: flex;
      gap: 12px;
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
  readonly accion = input<AccionSistema>();
  protected readonly navegador = inject(Navegador);
  protected readonly permisos = inject(Permisos);
  protected readonly sesion = inject(Sesion);
}
