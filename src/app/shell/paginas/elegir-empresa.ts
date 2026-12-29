import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ButtonDirective } from 'primeng/button';
import { Sesion } from '../../core/sesion/sesion';
import { ListaOpciones } from './lista-opciones';

/** Usuario de varias empresas (H-IDN-10), o cuenta sin empresa, como la de plataforma (R568). */
@Component({
  selector: 'sv-elegir-empresa',
  imports: [ButtonDirective, ListaOpciones],
  template: `
    <sv-lista-opciones
      [titulo]="textos().titulo"
      [mensaje]="textos().mensaje"
      [opciones]="opciones()"
      (elegida)="sesion.elegirEmpresa($event)"
    >
      @if (sinRespuesta()) {
        <button pButton type="button" (click)="sesion.cargarEmpresas()">Reintentar</button>
      }
      <button pButton type="button" severity="secondary" (click)="sesion.salir()">
        Cerrar sesión
      </button>
    </sv-lista-opciones>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ElegirEmpresa {
  protected readonly sesion = inject(Sesion);
  private readonly sinEmpresa = computed(() => this.sesion.estado() === 'sin-empresa');
  protected readonly sinRespuesta = computed(
    () => !this.sinEmpresa() && this.sesion.empresas() === null,
  );
  protected readonly opciones = computed(() =>
    this.sinEmpresa() ? [] : (this.sesion.empresas() ?? []),
  );
  protected readonly textos = computed(() => {
    if (this.sinEmpresa()) {
      return {
        titulo: 'Tu cuenta no tiene una empresa',
        mensaje: 'Pide al administrador de tu empresa que te invite, o ingresa con otra cuenta.',
      };
    }
    return this.sinRespuesta()
      ? { titulo: 'No se pudieron cargar tus empresas', mensaje: 'Vuelve a intentar.' }
      : { titulo: '¿En qué empresa vas a trabajar?', mensaje: 'Puedes cambiarla después.' };
  });
}
