import { Pipe, PipeTransform } from '@angular/core';
import { formatearImporte, redondearDecimal } from './decimal';

/** `precio | svImporte` muestra todos los decimales; `precio | svImporte: 2` redondea para mostrar. */
@Pipe({ name: 'svImporte' })
export class ImportePipe implements PipeTransform {
  transform(valor: string | null | undefined, decimales?: number): string {
    return formatearImporte(
      valor == null || decimales === undefined ? valor : redondearDecimal(valor, decimales),
    );
  }
}
