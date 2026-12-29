import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ButtonDirective } from 'primeng/button';
import { CONFIGURACION } from '../../core/config/configuracion';
import { Permisos } from '../../core/sesion/permisos';
import { Sesion } from '../../core/sesion/sesion';
import { EncabezadoPagina } from '../../ui/encabezado-pagina';

/** La contraseña y la verificación en dos pasos se gestionan en Keycloak (14 design §3). */
@Component({
  selector: 'sv-perfil',
  imports: [ButtonDirective, EncabezadoPagina],
  template: `
    <sv-encabezado-pagina titulo="Tu cuenta" />
    <dl>
      <dt>Nombre</dt>
      <dd>{{ sesion.claims()?.nombre }}</dd>
      <dt>Correo</dt>
      <dd>{{ sesion.claims()?.correo }}</dd>
      <dt>Rol</dt>
      <dd>{{ permisos.nombresRoles() }}</dd>
    </dl>
    <a pButton [href]="cuenta" target="_blank" rel="noopener">
      Cambiar contraseña y verificación en dos pasos
    </a>
  `,
  styles: `
    dl {
      display: grid;
      grid-template-columns: max-content 1fr;
      gap: 12px 24px;
      margin: 24px 0;
      padding: 24px;
      border: 1px solid var(--sv-border);
      border-radius: var(--sv-radius);
      background: var(--sv-surface);
    }
    dt {
      color: var(--sv-texto-3);
    }
    dd {
      margin: 0;
    }
    a {
      text-decoration: none;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Perfil {
  protected readonly sesion = inject(Sesion);
  protected readonly permisos = inject(Permisos);
  protected readonly cuenta = `${inject(CONFIGURACION).idpEmisor}/account/account-security/signing-in`;
}
