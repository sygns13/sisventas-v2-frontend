import { Pipe, PipeTransform } from '@angular/core';
import { formatearDecimal } from './decimal';

/** "1234.500000" → "1,234.5"; "-5" → "−5"; con `signo`, "+5"; sin cantidad, "—". */
export function formatearCantidad(valor: string | null | undefined, signo = false): string {
  if (valor == null) return '—';
  const texto = formatearDecimal(valor.replace('-', ''));
  if (valor.startsWith('-')) return `−${texto}`;
  return signo && texto !== '0' ? `+${texto}` : texto;
}

@Pipe({ name: 'svCantidad' })
export class CantidadPipe implements PipeTransform {
  transform(valor: string | null | undefined, signo?: 'signo'): string {
    return formatearCantidad(valor, signo === 'signo');
  }
}
