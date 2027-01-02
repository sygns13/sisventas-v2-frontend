import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FalloCarga } from '../../ui/fallo-carga';
import { Almacenes } from './almacenes';

/** Almacén de las pantallas de Inventario; va en `.sv-filtros`. */
@Component({
  selector: 'sv-selector-almacen',
  imports: [FalloCarga],
  template: `
    @if (almacenes.fallo()) {
      <sv-fallo-carga (reintentar)="almacenes.recargar()" />
    }
    @if (almacenes.sinAsignar()) {
      <p role="status">Sin establecimiento asignado. Pídeselo al administrador de tu empresa.</p>
    } @else {
      <label
        >Almacén
        <select #almacen class="sv-select" (change)="almacenes.elegidoId.set(almacen.value)">
          @for (a of almacenes.visibles(); track a.id) {
            <option [value]="a.id" [selected]="a.id === almacenes.elegidoId()">
              {{ a.nombre }}
            </option>
          }
        </select>
      </label>
    }
  `,
  styles: `
    :host {
      display: contents;
    }
    select {
      min-width: 220px;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SelectorAlmacen {
  protected readonly almacenes = inject(Almacenes);
}
