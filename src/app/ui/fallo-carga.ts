import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ButtonDirective } from 'primeng/button';

/** Una lectura falló: se avisa y se puede repetir, sin perder la pantalla. */
@Component({
  selector: 'sv-fallo-carga',
  imports: [ButtonDirective],
  template: `
    <div role="alert">
      <span>{{ mensaje() ?? 'No se pudieron cargar los datos. Revisa tu conexión.' }}</span>
      <button pButton type="button" severity="secondary" (click)="reintentar.emit()">
        Reintentar
      </button>
    </div>
  `,
  styles: `
    div {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 16px;
      border-radius: var(--sv-radius-control);
      background: var(--sv-chip-advertencia-bg);
      color: var(--sv-chip-advertencia-fg);
      font-size: 14px;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FalloCarga {
  /** El del servicio, si dijo por qué. */
  readonly mensaje = input<string>();
  readonly reintentar = output();
}
