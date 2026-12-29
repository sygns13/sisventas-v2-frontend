import { computed, inject, Injectable, signal } from '@angular/core';
import { Apollo } from 'apollo-angular';
import { firstValueFrom } from 'rxjs';
import { Shell_ContextoDocument, Shell_ContextoQuery } from '../../graphql/shell.generated';
import { Sesion } from '../sesion/sesion';

export type Establecimiento = Shell_ContextoQuery['misEstablecimientos'][number];
export type Modulo = Exclude<keyof Shell_ContextoQuery['modulos'], '__typename'>;

/** Empresa activa, sus módulos (ADR-014) y el establecimiento en uso. Se relee en cada carga de la página. */
@Injectable({ providedIn: 'root' })
export class Contexto {
  private readonly apollo = inject(Apollo);
  private readonly sesion = inject(Sesion);

  private readonly datos = signal<Shell_ContextoQuery | null>(null);
  readonly empresa = computed(() => this.datos()?.empresaActual ?? null);
  readonly establecimientos = computed(() => this.datos()?.misEstablecimientos ?? []);
  private readonly elegidoId = signal<string | null>(null);
  readonly establecimiento = computed<Establecimiento | null>(() => {
    const lista = this.establecimientos();
    return lista.length === 1
      ? (lista[0] ?? null)
      : (lista.find(({ id }) => id === this.elegidoId()) ?? null);
  });
  readonly faltaElegir = computed(
    () => this.establecimientos().length > 1 && !this.establecimiento(),
  );
  private carga: Promise<void> | null = null;

  cargar(): Promise<void> {
    this.carga ??= this.consultar().catch((error: unknown) => {
      this.carga = null;
      throw error;
    });
    return this.carga;
  }

  tieneModulo(modulo: Modulo): boolean {
    return this.datos()?.modulos[modulo] ?? false;
  }

  /** Se recuerda en este navegador, por empresa: solo el id (H-FE-01). */
  elegirEstablecimiento(id: string): void {
    this.elegidoId.set(id);
    localStorage.setItem(this.clave(), id);
  }

  private async consultar(): Promise<void> {
    const { data } = await firstValueFrom(this.apollo.query({ query: Shell_ContextoDocument }));
    if (!data) throw new Error('Shell_Contexto respondió sin datos');
    this.elegidoId.set(localStorage.getItem(this.clave()));
    this.datos.set(data);
  }

  private clave(): string {
    return `sv.establecimiento.${this.sesion.empresaId() ?? ''}`;
  }
}
