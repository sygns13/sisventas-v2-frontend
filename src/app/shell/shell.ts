import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { Contexto } from '../core/contexto/contexto';
import { Permisos } from '../core/sesion/permisos';
import { Sesion } from '../core/sesion/sesion';
import { menuVisible, rutaActiva } from './menu';

@Component({
  selector: 'sv-shell',
  imports: [RouterLink, RouterOutlet],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Shell {
  protected readonly contexto = inject(Contexto);
  protected readonly sesion = inject(Sesion);
  protected readonly permisos = inject(Permisos);
  protected readonly menu = computed(() =>
    menuVisible(
      (permiso) => this.permisos.puede(permiso),
      (modulo) => this.contexto.tieneModulo(modulo),
    ),
  );
  private readonly router = inject(Router);
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((evento) => evento instanceof NavigationEnd),
      map((evento) => evento.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );
  protected readonly activa = computed(() => rutaActiva(this.url()));
}
