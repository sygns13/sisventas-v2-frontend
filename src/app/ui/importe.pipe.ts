import { Pipe, PipeTransform } from '@angular/core';
import { formatearImporte } from './decimal';

@Pipe({ name: 'svImporte' })
export class ImportePipe implements PipeTransform {
  readonly transform = formatearImporte;
}
