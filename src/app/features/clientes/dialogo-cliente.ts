import { ChangeDetectionStrategy, Component, inject, output, signal } from '@angular/core';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ButtonDirective } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { firstValueFrom, Observable } from 'rxjs';
import { ClientesService } from '@api/clientes/clientes/clientes.service';
import { CondicionSunatService } from '@api/clientes/condicion-sunat/condicion-sunat.service';
import { CreditoService } from '@api/clientes/credito/credito.service';
import type {
  Cliente as ClienteApi,
  CondicionSunatCambioCondicionSunat,
} from '@api/clientes/modelo';
import { Comando, Intento } from '../../core/http/comando';
import type { Rechazo } from '../../core/http/errores';
import { conVersion } from '../../core/http/idempotencia';
import { Permisos } from '../../core/sesion/permisos';
import { Campo } from '../../ui/campo';
import { CampoNumerico } from '../../ui/campo-numerico';
import { DialogoFormulario } from '../../ui/dialogo-formulario';
import { ResumenProblema } from '../../ui/resumen-problema';
import { Cliente, crearFormulario, leer, llenar } from './cliente.formulario';
import { DatosCliente } from './datos-cliente';
import { RUC } from './documento';
import { TiposDocumento } from './tipos-documento';

/** Lo que hace falta para seguir modificando un cliente ya guardado. */
type Previo = Pick<Cliente, 'id' | 'version' | 'nombreComercial'>;

/** Nuevo y editar cliente (05-clientes §7). Datos, crédito y condición son comandos distintos: se envía lo que cambió. */
@Component({
  selector: 'sv-dialogo-cliente',
  imports: [
    ReactiveFormsModule,
    ButtonDirective,
    InputText,
    Campo,
    CampoNumerico,
    DatosCliente,
    DialogoFormulario,
    ResumenProblema,
  ],
  templateUrl: './dialogo-cliente.html',
  styleUrl: './dialogo-cliente.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DialogoCliente {
  /** Id del cliente que cambió: también si solo se guardó una parte y el diálogo sigue abierto. */
  readonly guardado = output<string>();
  /** El usuario prefiere ver el que ya tiene ese documento. */
  readonly existente = output<string>();
  /** Otro usuario lo cambió: hay que abrirlo otra vez con los datos actuales. */
  readonly rechazado = output<Rechazo>();

  private readonly clientes = inject(ClientesService);
  private readonly creditos = inject(CreditoService);
  private readonly condiciones = inject(CondicionSunatService);
  protected readonly puedeCredito = inject(Permisos).puede('clientes:credito');

  protected readonly datos = crearFormulario(inject(TiposDocumento).lista);
  protected readonly credito = new FormGroup({
    lineaCredito: new FormControl('', { nonNullable: true }),
    creditoBloqueado: new FormControl(false, { nonNullable: true }),
  });
  protected readonly condicion = new FormGroup({
    /** Vacío: no se registra a mano. */
    condicionSunat: new FormControl<CondicionSunatCambioCondicionSunat | ''>('', {
      nonNullable: true,
    }),
    estadoContribuyente: new FormControl('', {
      nonNullable: true,
      validators: Validators.maxLength(50),
    }),
  });
  protected readonly visible = signal(false);
  protected readonly previo = signal<Previo | null>(null);
  protected readonly comando = new Comando();
  private readonly intento = new Intento();

  abrir(cliente: Cliente | null): void {
    llenar(this.datos, cliente);
    this.credito.reset({
      lineaCredito: cliente?.credito.linea ?? '0',
      creditoBloqueado: cliente?.credito.bloqueoManual ?? false,
    });
    this.condicion.reset({
      condicionSunat: '',
      estadoContribuyente: cliente?.estadoContribuyente ?? '',
    });
    this.previo.set(cliente);
    this.comando.rechazo.set(null);
    this.visible.set(true);
  }

  protected async guardar(): Promise<void> {
    const formularios = [this.datos, this.credito, this.condicion];
    for (const formulario of formularios) formulario.markAllAsTouched();
    if (formularios.some(({ invalid }) => invalid)) return;

    const hechos: string[] = [];
    const paso = async (
      nombre: string,
      formulario: AbstractControl,
      accion: () => Promise<ClienteApi>,
    ): Promise<boolean> => {
      const listo = await this.comando.ejecutar(
        async () => {
          const { id, version, nombreComercial } = await accion();
          this.previo.set({ id, version, nombreComercial });
        },
        { formulario },
      );
      if (listo) {
        // Al reintentar no se envía otra vez
        formulario.markAsPristine();
        hechos.push(nombre);
      } else {
        this.avisar(hechos);
      }
      return listo;
    };
    const modificar = (
      comando: (id: string, o: { headers: Record<string, string> }) => Observable<ClienteApi>,
    ) => {
      const previo = this.previo();
      if (!previo) throw new Error('Sin cliente que modificar');
      return firstValueFrom(comando(previo.id, { headers: { ...conVersion(previo.version) } }));
    };

    if (!this.previo() || this.datos.dirty) {
      const datos = leer(this.datos, this.previo());
      const listo = await paso('los datos', this.datos, () =>
        this.previo()
          ? modificar((id, o) => this.clientes.modificarCliente(id, datos, o))
          : this.intento.enviar(datos, (c, o) => this.clientes.crearCliente(c, o)),
      );
      if (!listo) return;
    }
    if (this.puedeCredito && this.credito.dirty) {
      const { lineaCredito, creditoBloqueado } = this.credito.getRawValue();
      const cambio = { lineaCredito: lineaCredito || '0', creditoBloqueado };
      const listo = await paso('el crédito', this.credito, () =>
        modificar((id, o) => this.creditos.asignarCredito(id, cambio, o)),
      );
      if (!listo) return;
    }
    const { condicionSunat, estadoContribuyente } = this.condicion.getRawValue();
    if (this.puedeCredito && condicionSunat && this.datos.value.tipoDocumento === RUC) {
      const cambio = { condicionSunat, estadoContribuyente: estadoContribuyente.trim() || null };
      const listo = await paso('la condición', this.condicion, () =>
        modificar((id, o) => this.condiciones.registrarCondicionSunat(id, cambio, o)),
      );
      if (!listo) return;
    }
    this.visible.set(false);
    const id = this.previo()?.id;
    if (id) this.guardado.emit(id);
  }

  protected verExistente(id: string): void {
    this.visible.set(false);
    this.existente.emit(id);
  }

  /** Un paso falló: dice qué quedó guardado; si otro usuario cambió el cliente, cierra. */
  private avisar(hechos: readonly string[]): void {
    const id = this.previo()?.id;
    if (id && hechos.length > 0) {
      this.comando.rechazo.update(
        (rechazo) =>
          rechazo && {
            ...rechazo,
            problema: {
              ...rechazo.problema,
              detail:
                `Ya se guardó: ${hechos.join(' y ')}. ${rechazo.problema.detail ?? ''}`.trim(),
            },
          },
      );
      this.guardado.emit(id);
    }
    const rechazo = this.comando.rechazo();
    if (rechazo?.problema.status === 412) {
      this.visible.set(false);
      this.rechazado.emit(rechazo);
    }
  }
}
