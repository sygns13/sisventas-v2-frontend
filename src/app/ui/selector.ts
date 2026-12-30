import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  forwardRef,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { ControlValueAccessor, FormsModule, NG_VALUE_ACCESSOR } from '@angular/forms';
import { AutoComplete, AutoCompleteCompleteEvent } from 'primeng/autocomplete';

export interface Opcion {
  readonly id: string;
  readonly nombre: string;
  /** Segunda línea de la lista: código, abreviatura… */
  readonly detalle?: string;
}

/** Busca en el servidor las opciones que coinciden con el texto. */
export type Buscar = (texto: string) => Promise<readonly Opcion[]>;

/**
 * Elegir uno (o varios, con `multiple`) de un listado que no cabe en un `<select>`. El control recibe la `Opcion`
 * completa o null; con `multiple`, un arreglo.
 */
@Component({
  selector: 'sv-selector',
  imports: [AutoComplete, FormsModule],
  template: `
    <p-autocomplete
      #buscador
      optionLabel="nombre"
      dataKey="id"
      appendTo="body"
      emptyMessage="No hay resultados."
      [forceSelection]="true"
      [dropdown]="true"
      dropdownAriaLabel="Ver opciones"
      [fluid]="true"
      [delay]="250"
      [motionOptions]="sinAnimacion"
      [minQueryLength]="0"
      [placeholder]="ejemplo()"
      [suggestions]="opciones()"
      [disabled]="deshabilitado()"
      [ngModel]="multiple() ? null : valor()"
      [ngModelOptions]="{ standalone: true }"
      (ngModelChange)="elegir($event)"
      (completeMethod)="completar($event)"
      (onBlur)="avisarSalida()"
    >
      <ng-template #item let-opcion>
        <span class="opcion">
          {{ opcion.nombre }}
          @if (opcion.detalle) {
            <small>{{ opcion.detalle }}</small>
          }
        </span>
      </ng-template>
    </p-autocomplete>
    @if (multiple() && elegidas().length > 0) {
      <ul aria-label="Elegidos">
        @for (opcion of elegidas(); track opcion.id) {
          <li>
            {{ opcion.nombre }}
            <button
              type="button"
              [attr.aria-label]="'Quitar ' + opcion.nombre"
              [disabled]="deshabilitado()"
              (click)="quitar(opcion)"
            >
              ×
            </button>
          </li>
        }
      </ul>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .opcion {
      display: flex;
      flex-direction: column;
      font-size: 14px;
    }
    small {
      font-size: 12px;
      color: var(--sv-texto-3);
    }
    ul {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin: 8px 0 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: flex;
      align-items: center;
      padding-left: 12px;
      border-radius: 999px;
      background: var(--sv-chip-neutro-bg);
      color: var(--sv-chip-neutro-fg);
      font-size: 13px;
      font-weight: 500;
    }
    button {
      min-width: 32px;
      min-height: 32px;
      border: 0;
      background: none;
      color: inherit;
      font-size: 18px;
      cursor: pointer;
    }
  `,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => Selector), multi: true }],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Selector implements ControlValueAccessor {
  readonly buscar = input.required<Buscar>();
  readonly multiple = input(false, { transform: booleanAttribute });
  readonly ejemplo = input('Escribe para buscar');
  /** Elección del usuario; no avisa de lo que pone la pantalla. */
  readonly elegida = output<Opcion | null>();

  protected readonly valor = signal<Opcion | readonly Opcion[] | null>(null);
  protected readonly elegidas = computed<readonly Opcion[]>(() => {
    const valor = this.valor();
    return Array.isArray(valor) ? (valor as readonly Opcion[]) : [];
  });
  private readonly buscador = viewChild.required<AutoComplete>('buscador');
  protected readonly opciones = signal<Opcion[]>([]);
  /**
   * PrimeNG 22 vuelve a cerrar cuando termina la animación de cierre: si ya se escribía otra búsqueda, borraba el texto y
   * ocultaba sus resultados.
   */
  protected readonly sinAnimacion = { disabled: true };
  protected readonly deshabilitado = signal(false);
  protected avisarSalida: () => void = () => undefined;
  private avisarCambio: (valor: Opcion | readonly Opcion[] | null) => void = () => undefined;
  private pedido = 0;

  writeValue(valor: Opcion | readonly Opcion[] | null): void {
    this.valor.set(valor);
  }

  registerOnChange(aviso: (valor: Opcion | readonly Opcion[] | null) => void): void {
    this.avisarCambio = aviso;
  }

  registerOnTouched(aviso: () => void): void {
    this.avisarSalida = aviso;
  }

  setDisabledState(deshabilitado: boolean): void {
    this.deshabilitado.set(deshabilitado);
  }

  /** Mientras se escribe llega el texto: hasta elegir una opción, el valor es null. */
  protected elegir(valor: Opcion | string | null): void {
    const elegida = typeof valor === 'string' ? null : valor;
    if (elegida) this.pedido++; // una búsqueda en curso ya no reabre la lista
    if (this.multiple()) {
      if (!elegida) return;
      // PrimeNG no deja accesible su modo múltiple: el buscador agrega y queda vacío para el siguiente
      this.buscador().clear();
      if (this.elegidas().some(({ id }) => id === elegida.id)) return;
      this.cambiar([...this.elegidas(), elegida]);
      return;
    }
    if (typeof valor !== 'string') this.valor.set(elegida);
    this.avisarCambio(elegida);
    this.elegida.emit(elegida);
  }

  protected quitar(opcion: Opcion): void {
    this.cambiar(this.elegidas().filter(({ id }) => id !== opcion.id));
  }

  private cambiar(elegidas: readonly Opcion[]): void {
    this.valor.set(elegidas);
    this.avisarCambio(elegidas);
    this.avisarSalida();
  }

  /**
   * PrimeNG abre la lista en cuanto `loading` es true, con las opciones anteriores: aquí solo lo es al llegar las nuevas.
   */
  protected async completar({ originalEvent, query }: AutoCompleteCompleteEvent): Promise<void> {
    const buscador = this.buscador();
    buscador.loading.set(false);
    if (this.abandonado(query)) return;
    const campo = buscador.inputEL()?.nativeElement as HTMLInputElement | undefined;
    // La búsqueda sale 250 ms después de escribir: si el texto ya es otro, no pisa a "Ver opciones" ni a lo elegido
    if (originalEvent.type === 'input' && campo?.value !== query) return;
    const texto = campo?.value;
    const pedido = ++this.pedido;
    const encontradas = await this.buscar()(query).catch(() => []);
    // Una respuesta atrasada no pisa a la última búsqueda
    if (pedido !== this.pedido || this.abandonado(query) || campo?.value !== texto) return;
    this.opciones.set([...encontradas]);
    buscador.loading.set(true);
  }

  /** Salió del campo antes de ver los resultados: no se abren, y un texto que no es la opción elegida se borra. */
  private abandonado(texto: string): boolean {
    const buscador = this.buscador();
    if (buscador.focused()) return false;
    // Con la lista abierta, el foco sale al pulsar una opción: borrar ahora perdería ese clic
    const valor = this.valor() as Opcion | null;
    if (!buscador.overlayVisible() && (this.multiple() || texto !== valor?.nombre)) {
      buscador.clear();
    }
    return true;
  }
}
