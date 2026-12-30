import { ChangeDetectionStrategy, Component, inject, output, signal } from '@angular/core';
import { ButtonDirective } from 'primeng/button';
import { ClientesService } from '@api/clientes/clientes/clientes.service';
import { Comando, Intento } from '../../core/http/comando';
import { DialogoFormulario } from '../../ui/dialogo-formulario';
import { ResumenProblema } from '../../ui/resumen-problema';
import { crearFormulario, leer, llenar } from './cliente.formulario';
import { DatosCliente } from './datos-cliente';
import { TiposDocumento } from './tipos-documento';

/** Alta rápida para Nueva venta (05-clientes §7): `alta.abrir()` y, al terminar, `(elegido)` con el id del cliente. */
@Component({
  selector: 'sv-alta-cliente',
  imports: [ButtonDirective, DatosCliente, DialogoFormulario, ResumenProblema],
  template: `
    <sv-dialogo-formulario
      titulo="Nuevo cliente"
      accion="Registrar"
      ancho="620px"
      [ocupado]="comando.ocupado()"
      [(visible)]="visible"
      (guardar)="guardar()"
    >
      @if (visible()) {
        <sv-datos-cliente minimos [formulario]="formulario" />
      }
      <sv-resumen-problema
        [problema]="comando.rechazo()?.problema ?? null"
        [sueltos]="comando.rechazo()?.sueltos ?? []"
      />
      @if (comando.rechazo()?.problema?.clienteId; as id) {
        <button pButton svAccion type="button" severity="secondary" (click)="terminar(id)">
          Usar el cliente existente
        </button>
      }
    </sv-dialogo-formulario>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AltaCliente {
  /** El registrado, o el que ya tenía ese documento: puede estar inactivo. */
  readonly elegido = output<string>();

  private readonly api = inject(ClientesService);
  protected readonly formulario = crearFormulario(inject(TiposDocumento).lista);
  protected readonly visible = signal(false);
  protected readonly comando = new Comando();
  private readonly intento = new Intento();

  abrir(): void {
    llenar(this.formulario, null);
    this.comando.rechazo.set(null);
    this.visible.set(true);
  }

  protected async guardar(): Promise<void> {
    this.formulario.markAllAsTouched();
    if (this.formulario.invalid) return;
    let id = '';
    const listo = await this.comando.ejecutar(
      async () => {
        const datos = leer(this.formulario, null);
        ({ id } = await this.intento.enviar(datos, (c, o) => this.api.crearCliente(c, o)));
      },
      { formulario: this.formulario },
    );
    if (listo) this.terminar(id);
  }

  protected terminar(id: string): void {
    this.visible.set(false);
    this.elegido.emit(id);
  }
}
