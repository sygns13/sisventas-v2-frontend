import { ChangeDetectionStrategy, Component, inject, output, signal } from '@angular/core';
import { Apollo } from 'apollo-angular';
import { firstValueFrom } from 'rxjs';
import { LotesService } from '@api/inventario/lotes/lotes.service';
import { Comando } from '../../core/http/comando';
import {
  Inventario_LotesDocument,
  Inventario_LotesQuery,
} from '../../graphql/inventario-lotes.generated';
import { CantidadPipe } from '../../ui/cantidad.pipe';
import { DialogoFormulario } from '../../ui/dialogo-formulario';
import { fechaLarga } from '../../ui/fechas';
import { ResumenProblema } from '../../ui/resumen-problema';

type Lote = Inventario_LotesQuery['lotes']['items'][number];
const TAMANO = 100;

/** El de la API (R275): orden manual y, a igual orden, el que vence antes; sin vencimiento, al final. */
export function porSalida(a: Lote, b: Lote): number {
  const clave = ({ fechaVencimiento, id }: Lote) => `${fechaVencimiento ?? '9999'} ${id}`;
  return a.orden - b.orden || (clave(a) < clave(b) ? -1 : 1);
}

/** Orden en que salen los lotes activos de un producto (H-INV-07): se envían todos. */
@Component({
  selector: 'sv-orden-lotes',
  imports: [CantidadPipe, DialogoFormulario, ResumenProblema],
  template: `
    <sv-dialogo-formulario
      titulo="Orden de salida"
      ancho="560px"
      [ocupado]="comando.ocupado()"
      [(visible)]="visible"
      (guardar)="guardar()"
    >
      <p class="sv-tenue">{{ producto() }}. Sale primero el de arriba; los vencidos no salen.</p>
      <ol>
        @for (lote of lotes(); track lote.id) {
          <li>
            <span>
              <strong>{{ lote.codigo }}</strong>
              <small
                >{{
                  lote.fechaVencimiento
                    ? 'Vence ' + fecha(lote.fechaVencimiento)
                    : 'Sin vencimiento'
                }}
                · {{ lote.fisicoBase | svCantidad }} und.</small
              >
            </span>
            <button
              type="button"
              [attr.aria-label]="'Subir ' + lote.codigo"
              [disabled]="$first"
              (click)="mover($index, -1)"
            >
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 10l5-5 5 5" /></svg>
            </button>
            <button
              type="button"
              [attr.aria-label]="'Bajar ' + lote.codigo"
              [disabled]="$last"
              (click)="mover($index, 1)"
            >
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 6l5 5 5-5" /></svg>
            </button>
          </li>
        }
      </ol>
      <sv-resumen-problema
        [problema]="comando.rechazo()?.problema ?? null"
        [sueltos]="comando.rechazo()?.sueltos ?? []"
      />
    </sv-dialogo-formulario>
  `,
  styles: `
    p {
      margin: 0;
    }
    ol {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 0;
      border-top: 1px solid var(--sv-border-suave);
    }
    span {
      display: flex;
      flex: 1;
      flex-direction: column;
      min-width: 0;
      font-size: 14px;
    }
    small {
      font-size: 12px;
      color: var(--sv-texto-3);
    }
    button {
      width: 40px;
      height: 40px;
      padding: 0;
      border: 1px solid var(--sv-border-campo);
      border-radius: var(--sv-radius-control);
      background: var(--sv-surface);
      color: var(--sv-texto);
      cursor: pointer;
    }
    button:disabled {
      opacity: 0.4;
      cursor: default;
    }
    svg {
      width: 16px;
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrdenLotes {
  readonly guardado = output();

  private readonly api = inject(LotesService);
  private readonly apollo = inject(Apollo);
  protected readonly visible = signal(false);
  protected readonly producto = signal('');
  protected readonly lotes = signal<readonly Lote[]>([]);
  readonly comando = new Comando();
  protected readonly fecha = fechaLarga;
  private ambito = { productoId: '', establecimientoId: '' };

  /** Devuelve si se pudo abrir; si no, el rechazo queda en `comando`. */
  async abrir(producto: Lote['producto'], establecimientoId: string): Promise<boolean> {
    this.ambito = { productoId: producto.id, establecimientoId };
    this.producto.set(producto.nombre);
    const listo = await this.comando.ejecutar(async () => {
      this.lotes.set((await this.leer()).sort(porSalida));
    });
    if (listo) this.visible.set(true);
    return listo;
  }

  protected mover(indice: number, paso: 1 | -1): void {
    this.lotes.update((lotes) => {
      const nuevos = [...lotes];
      const [lote] = nuevos.splice(indice, 1);
      if (lote) nuevos.splice(indice + paso, 0, lote);
      return nuevos;
    });
  }

  protected async guardar(): Promise<void> {
    const loteIds = this.lotes().map(({ id }) => id);
    if (
      await this.comando.ejecutar(() =>
        firstValueFrom(this.api.ordenarLotes({ ...this.ambito, loteIds })),
      )
    ) {
      this.visible.set(false);
      this.guardado.emit();
    }
  }

  private async leer(): Promise<Lote[]> {
    const todos: Lote[] = [];
    for (let pagina = 0; ; pagina++) {
      const { data } = await firstValueFrom(
        this.apollo.query({
          query: Inventario_LotesDocument,
          variables: { ...this.ambito, activo: true, pagina, tamano: TAMANO },
          fetchPolicy: 'network-only',
        }),
      );
      if (!data) throw new Error('Respuesta sin datos');
      todos.push(...data.lotes.items);
      if (data.lotes.items.length < TAMANO) return todos;
    }
  }
}
