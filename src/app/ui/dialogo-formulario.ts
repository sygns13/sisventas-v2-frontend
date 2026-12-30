import { ChangeDetectionStrategy, Component, input, model, output } from '@angular/core';
import { ButtonDirective } from 'primeng/button';
import { Dialog } from 'primeng/dialog';

/**
 * Alta o edición en un diálogo; los campos van como contenido. Emite `guardar` y sigue abierto: lo cierra la pantalla
 * cuando el comando termina.
 */
@Component({
  selector: 'sv-dialogo-formulario',
  imports: [ButtonDirective, Dialog],
  template: `
    <p-dialog
      [modal]="true"
      [draggable]="false"
      [resizable]="false"
      [closable]="!ocupado()"
      [closeOnEscape]="!ocupado()"
      closeAriaLabel="Cerrar"
      [header]="titulo()"
      [style]="{ width: ancho(), maxWidth: '95vw' }"
      [(visible)]="visible"
    >
      <form novalidate (submit)="$event.preventDefault(); guardar.emit()">
        <ng-content />
        <div class="acciones">
          <span><ng-content select="[svAccion]" /></span>
          <button
            pButton
            type="button"
            severity="secondary"
            [disabled]="ocupado()"
            (click)="visible.set(false)"
          >
            Cancelar
          </button>
          <button pButton type="submit" [disabled]="ocupado()">{{ accion() }}</button>
        </div>
      </form>
    </p-dialog>
  `,
  styles: `
    form {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .acciones {
      display: flex;
      gap: 10px;
      margin-top: 8px;
    }
    .acciones span {
      margin-right: auto;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DialogoFormulario {
  readonly visible = model(false);
  readonly titulo = input.required<string>();
  readonly accion = input('Guardar');
  readonly ancho = input('480px');
  readonly ocupado = input(false);
  readonly guardar = output();
}
