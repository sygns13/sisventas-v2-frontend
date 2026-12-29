import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Contexto } from '../../core/contexto/contexto';
import { ListaOpciones } from './lista-opciones';

/** Usuario con más de un establecimiento asignado y ninguno recordado (H-FE-01). */
@Component({
  selector: 'sv-elegir-establecimiento',
  imports: [ListaOpciones],
  template: `
    <sv-lista-opciones
      titulo="¿En qué establecimiento estás?"
      [mensaje]="contexto.empresa()?.razonSocial ?? ''"
      [opciones]="opciones()"
      (elegida)="elegir($event)"
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ElegirEstablecimiento {
  protected readonly contexto = inject(Contexto);
  private readonly router = inject(Router);
  private readonly ubicacion = inject(Location);
  protected readonly opciones = computed(() =>
    this.contexto.establecimientos().map(({ id, nombre, codigo }) => ({
      id,
      nombre,
      detalle: `Código ${codigo}`,
    })),
  );

  protected elegir(id: string): void {
    this.contexto.elegirEstablecimiento(id);
    // La barra de direcciones conserva la ruta pedida (guardas.ts)
    void this.router.navigateByUrl(this.ubicacion.path());
  }
}
