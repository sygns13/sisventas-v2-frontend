import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  input,
  model,
  output,
} from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonDirective } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { Textarea } from 'primeng/textarea';
import { Campo } from './campo';

/**
 * Confirmación de una acción con motivo obligatorio (anular, devolver, desactivar…). Emite el motivo y sigue abierto:
 * lo cierra la pantalla cuando el comando termina.
 */
@Component({
  selector: 'sv-dialogo-motivo',
  imports: [ReactiveFormsModule, ButtonDirective, Dialog, Textarea, Campo],
  template: `
    <p-dialog
      [modal]="true"
      [draggable]="false"
      [resizable]="false"
      [closable]="!ocupado()"
      [closeOnEscape]="!ocupado()"
      closeAriaLabel="Cerrar"
      [header]="titulo()"
      [style]="{ width: '480px', maxWidth: '95vw' }"
      [(visible)]="visible"
      (onShow)="motivo.reset()"
    >
      <p>{{ mensaje() }}</p>
      <sv-campo etiqueta="Motivo">
        <textarea pTextarea rows="3" [formControl]="motivo"></textarea>
      </sv-campo>
      <ng-content />
      <div class="acciones">
        <button
          pButton
          type="button"
          severity="secondary"
          [disabled]="ocupado()"
          (click)="visible.set(false)"
        >
          Cancelar
        </button>
        <button
          pButton
          type="button"
          [severity]="peligro() ? 'danger' : 'primary'"
          [disabled]="ocupado()"
          (click)="confirmar()"
        >
          {{ accion() }}
        </button>
      </div>
    </p-dialog>
  `,
  styles: `
    p {
      margin: 0 0 16px;
      font-size: 14px;
      line-height: 1.5;
      color: var(--sv-texto-2);
    }
    .acciones {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
      margin-top: 24px;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DialogoMotivo {
  readonly visible = model(false);
  readonly titulo = input.required<string>();
  readonly mensaje = input('');
  readonly accion = input('Confirmar');
  readonly peligro = input(false, { transform: booleanAttribute });
  /** Comando en curso: evita confirmar dos veces. */
  readonly ocupado = input(false, { transform: booleanAttribute });
  readonly confirmado = output<string>();

  protected readonly motivo = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.pattern(/\S/)],
  });

  protected confirmar(): void {
    this.motivo.markAsTouched();
    if (this.motivo.valid) this.confirmado.emit(this.motivo.value.trim());
  }
}
