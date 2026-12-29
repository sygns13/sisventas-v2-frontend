import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ChipEstado } from '../ui/chip-estado';
import { EncabezadoPagina } from '../ui/encabezado-pagina';

/** Ocupa las rutas del menú cuya pantalla llega en T5 a T13. */
@Component({
  selector: 'sv-en-construccion',
  imports: [ChipEstado, EncabezadoPagina],
  template: `
    <sv-encabezado-pagina [titulo]="titulo()" [area]="area()">
      <sv-chip-estado texto="En construcción" tipo="advertencia" />
    </sv-encabezado-pagina>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EnConstruccion {
  readonly titulo = input.required<string>();
  readonly area = input('');
}
