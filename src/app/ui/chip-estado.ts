import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Tag } from 'primeng/tag';

export type TipoChip = 'ok' | 'advertencia' | 'error' | 'descuento' | 'proceso' | 'neutro';

/** Severidad de Tag con los colores de cada chip en el preset. */
const SEVERIDAD = {
  ok: 'success',
  advertencia: 'warn',
  error: 'danger',
  descuento: 'contrast',
  proceso: 'info',
  neutro: 'secondary',
} as const satisfies Record<TipoChip, string>;

@Component({
  selector: 'sv-chip-estado',
  imports: [Tag],
  template: '<p-tag [value]="texto()" [severity]="severidad()" />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChipEstado {
  readonly texto = input.required<string>();
  readonly tipo = input<TipoChip>('neutro');
  protected readonly severidad = computed(() => SEVERIDAD[this.tipo()]);
}
