import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  output,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { map } from 'rxjs';
import { ButtonDirective } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { MovimientosService } from '@api/inventario/movimientos/movimientos.service';
import { Comando, Intento } from '../../core/http/comando';
import { Campo } from '../../ui/campo';
import { DialogoFormulario } from '../../ui/dialogo-formulario';
import { fechaEnLima } from '../../ui/fechas';
import { ResumenProblema } from '../../ui/resumen-problema';
import type { Opcion } from '../../ui/selector';
import { Almacenes } from './almacenes';
import { DatosGuia } from './datos-guia';
import { LineaMovimiento } from './linea-movimiento';
import {
  ajustar,
  crearFormulario,
  crearLinea,
  leerAjuste,
  leerMovimiento,
  leerTransferencia,
  TipoRegistro,
  traducir,
} from './movimiento.formulario';
import { MOTIVOS } from './presentacion';

export interface Apertura {
  readonly tipo?: TipoRegistro;
  readonly almacenId?: string;
  /** Conteo inicial (H-INV-09): fija el tipo y marca lo contado. */
  readonly inicial?: boolean;
  readonly productos?: readonly Opcion[];
}

/** Registrar movimiento (07-inventario §7): retiro, ingreso libre, ajuste por conteo o transferencia. */
@Component({
  selector: 'sv-dialogo-movimiento',
  imports: [
    ReactiveFormsModule,
    ButtonDirective,
    InputText,
    Campo,
    DatosGuia,
    DialogoFormulario,
    LineaMovimiento,
    ResumenProblema,
  ],
  templateUrl: './dialogo-movimiento.html',
  styleUrl: './dialogo-movimiento.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DialogoMovimiento {
  readonly registrado = output();

  private readonly api = inject(MovimientosService);
  protected readonly almacenes = inject(Almacenes);
  protected readonly visible = signal(false);
  protected readonly inicial = signal(false);
  protected readonly formulario = crearFormulario();
  protected readonly comando = new Comando();
  private readonly intento = new Intento();

  private readonly valor = toSignal(
    this.formulario.valueChanges.pipe(map(() => this.formulario.getRawValue())),
    { initialValue: this.formulario.getRawValue() },
  );
  protected readonly tipo = computed(() => this.valor().tipo);
  protected readonly almacenId = computed(() => this.valor().establecimientoId);
  protected readonly motivoCodigo = computed(() => this.valor().motivoCodigo);
  protected readonly esTransferencia = computed(() => this.tipo() === 'TRANSFERENCIA');
  protected readonly motivos = computed(() => {
    const tipo = this.tipo();
    return tipo === 'TRANSFERENCIA' ? [] : Object.entries(MOTIVOS[tipo]);
  });
  protected readonly lugares = computed(() =>
    this.esTransferencia() ? this.almacenes.origenes() : this.almacenes.visibles(),
  );
  protected readonly destinos = computed(() =>
    this.almacenes.todos().filter(({ id }) => id !== this.almacenId()),
  );

  abrir({ tipo = 'RETIRO', almacenId, inicial = false, productos = [] }: Apertura = {}): void {
    const { lineas } = this.formulario.controls;
    this.comando.rechazo.set(null);
    this.inicial.set(inicial);
    lineas.clear();
    this.formulario.reset({
      tipo,
      establecimientoId: almacenId ?? this.almacenes.elegidoId(),
      guia: { datosTraslado: { fechaInicio: fechaEnLima() } },
    });
    for (const producto of productos.length > 0 ? productos : [null]) {
      lineas.push(crearLinea(producto));
    }
    this.cambiarTipo();
    this.visible.set(true);
  }

  protected cambiarTipo(): void {
    const { tipo, establecimientoId, motivoCodigo } = this.formulario.controls;
    motivoCodigo.reset(tipo.value === 'AJUSTE' ? 'CONTEO' : '');
    // Un origen inactivo solo vale en una transferencia
    if (!this.lugares().some(({ id }) => id === establecimientoId.value)) {
      establecimientoId.setValue(this.almacenes.elegidoId());
    }
    ajustar(this.formulario);
  }

  protected revisarMotivo(): void {
    this.formulario.controls.motivo.updateValueAndValidity();
  }

  /** El destino no puede ser el origen. */
  protected revisarDestino(): void {
    const { establecimientoId, destinoId } = this.formulario.controls;
    if (destinoId.value === establecimientoId.value) destinoId.setValue('');
  }

  protected agregar(): void {
    this.formulario.controls.lineas.push(crearLinea());
  }

  protected async guardar(): Promise<void> {
    this.formulario.markAllAsTouched();
    if (this.formulario.invalid) return;
    const listo = await this.comando.ejecutar(
      async () => {
        try {
          await this.enviar();
        } catch (error) {
          throw traducir(error);
        }
      },
      { formulario: this.formulario },
    );
    if (listo) {
      this.visible.set(false);
      this.registrado.emit();
    }
  }

  private enviar(): Promise<unknown> {
    switch (this.tipo()) {
      case 'TRANSFERENCIA':
        return this.intento.enviar(leerTransferencia(this.formulario), (cuerpo, o) =>
          this.api.registrarTransferencia(cuerpo, o),
        );
      case 'AJUSTE':
        return this.intento.enviar(leerAjuste(this.formulario, this.inicial()), (cuerpo, o) =>
          this.api.registrarAjuste(cuerpo, o),
        );
      default:
        return this.intento.enviar(leerMovimiento(this.formulario), (cuerpo, o) =>
          this.api.registrarMovimiento(cuerpo, o),
        );
    }
  }
}
