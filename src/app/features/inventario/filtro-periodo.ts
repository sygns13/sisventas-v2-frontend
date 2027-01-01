import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { InputText } from 'primeng/inputtext';
import { fechaEnLima, sumarDias } from '../../ui/fechas';

const DIAS = 30;
const MAXIMO_DIAS = 366;

/** Rango de fechas de negocio, inclusive: 30 días por defecto y un año como máximo (R650). */
export class Periodo {
  readonly desde = signal(sumarDias(fechaEnLima(), 1 - DIAS));
  readonly hasta = signal(fechaEnLima());
  readonly error = computed(() => {
    const [desde, hasta] = [this.desde(), this.hasta()];
    if (!desde || !hasta) return 'Elige las dos fechas.';
    if (desde > hasta) return 'La primera fecha es posterior a la última.';
    return sumarDias(desde, MAXIMO_DIAS) <= hasta ? 'El rango máximo es de un año.' : '';
  });
}

@Component({
  selector: 'sv-filtro-periodo',
  imports: [InputText],
  template: `
    <label
      >Desde
      <input
        #desde
        pInputText
        type="date"
        [value]="periodo().desde()"
        (change)="periodo().desde.set(desde.value)"
      />
    </label>
    <label
      >Hasta
      <input
        #hasta
        pInputText
        type="date"
        [value]="periodo().hasta()"
        (change)="periodo().hasta.set(hasta.value)"
      />
    </label>
    <span role="alert">{{ periodo().error() }}</span>
  `,
  styles: `
    :host {
      display: contents;
    }
    label {
      display: flex;
      flex-direction: column;
      gap: 6px;
      font-size: 13px;
      font-weight: 500;
      color: var(--sv-texto-2);
    }
    input {
      height: 44px;
      box-sizing: border-box;
    }
    span {
      order: 1;
      flex-basis: 100%;
      font-size: 12px;
      font-weight: 500;
      color: var(--sv-peligro);
    }
    span:empty {
      display: none;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FiltroPeriodo {
  readonly periodo = input.required<Periodo>();
}
