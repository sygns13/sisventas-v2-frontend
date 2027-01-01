import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonDirective } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { firstValueFrom } from 'rxjs';
import { LotesService } from '@api/inventario/lotes/lotes.service';
import { consultar } from '../../core/graphql/consulta';
import { Comando } from '../../core/http/comando';
import { conVersion } from '../../core/http/idempotencia';
import {
  Inventario_LotesDocument,
  Inventario_LotesQuery,
} from '../../graphql/inventario-lotes.generated';
import { Campo } from '../../ui/campo';
import { CantidadPipe } from '../../ui/cantidad.pipe';
import { ChipEstado } from '../../ui/chip-estado';
import { DialogoFormulario } from '../../ui/dialogo-formulario';
import { EncabezadoPagina } from '../../ui/encabezado-pagina';
import { FalloCarga } from '../../ui/fallo-carga';
import { fechaLarga } from '../../ui/fechas';
import { ResumenProblema } from '../../ui/resumen-problema';
import { Secciones } from '../../ui/secciones';
import { Opcion, Selector } from '../../ui/selector';
import { Celda, Columna, TablaPaginada } from '../../ui/tabla-paginada';
import { conTexto } from '../../ui/validadores';
import { ACTIVO, Estado } from '../filtros';
import { Opciones } from '../opciones';
import { Almacenes } from './almacenes';
import { alCambiarStock } from './en-vivo';
import { OrdenLotes } from './orden-lotes';
import { Situacion, SITUACION } from './presentacion';
import { SelectorAlmacen } from './selector-almacen';

type Lote = Inventario_LotesQuery['lotes']['items'][number];

/** Lotes de un almacén (07-inventario §7): vencimiento, orden de salida y estado. Nacen en un ingreso. */
@Component({
  selector: 'sv-lotes',
  imports: [
    ReactiveFormsModule,
    ButtonDirective,
    InputText,
    Campo,
    CantidadPipe,
    Celda,
    ChipEstado,
    DialogoFormulario,
    EncabezadoPagina,
    FalloCarga,
    OrdenLotes,
    ResumenProblema,
    Secciones,
    Selector,
    SelectorAlmacen,
    TablaPaginada,
  ],
  templateUrl: './lotes.html',
  styleUrl: './listado.scss',
  host: { class: 'sv-pagina' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Lotes {
  private readonly api = inject(LotesService);
  protected readonly almacenes = inject(Almacenes);
  protected readonly opciones = inject(Opciones);
  protected readonly chip = (situacion: Situacion) => SITUACION[situacion];
  protected readonly fecha = fechaLarga;
  protected readonly columnas = computed<readonly Columna[]>(() => [
    { clave: 'lote', titulo: 'Lote', ancho: '15%' },
    { clave: 'producto', titulo: 'Producto', ancho: '22%' },
    { clave: 'vence', titulo: 'Vence' },
    { clave: 'fisico', titulo: 'Físico', numerica: true },
    { clave: 'reservado', titulo: 'Reservado', numerica: true },
    { clave: 'situacion', titulo: 'Estado', ancho: '11%' },
    ...(this.almacenes.puedeMover()
      ? [{ clave: 'acciones', titulo: 'Acciones', numerica: true }]
      : []),
  ]);

  protected readonly filtroProducto = new FormControl<Opcion | null>(null);
  private readonly producto = toSignal(this.filtroProducto.valueChanges, { initialValue: null });
  protected readonly situacion = signal<Situacion | ''>('');
  protected readonly estado = signal<Estado>('activos');
  protected readonly pagina = linkedSignal({
    source: () => [
      this.almacenes.elegidoId(),
      this.producto()?.id,
      this.situacion(),
      this.estado(),
    ],
    computation: () => 0,
  });
  protected readonly consulta = consultar(Inventario_LotesDocument, () => {
    const establecimientoId = this.almacenes.elegidoId();
    return establecimientoId
      ? {
          establecimientoId,
          productoId: this.producto()?.id ?? null,
          situacion: this.situacion() || null,
          activo: ACTIVO[this.estado()],
          pagina: this.pagina(),
        }
      : undefined;
  });

  protected readonly cambio = new Comando();
  protected readonly visible = signal(false);
  private readonly editado = signal<Lote | null>(null);
  protected readonly edicion = new Comando();
  protected readonly formulario = new FormGroup({
    codigo: new FormControl('', {
      nonNullable: true,
      validators: [conTexto, Validators.maxLength(60)],
    }),
    fechaVencimiento: new FormControl('', { nonNullable: true }),
  });

  constructor() {
    alCambiarStock(this.almacenes.elegidoId, () => {
      this.consulta.recargar();
    });
  }

  protected editar(lote: Lote): void {
    this.editado.set(lote);
    this.edicion.rechazo.set(null);
    this.cambio.rechazo.set(null);
    this.formulario.reset({
      codigo: lote.codigo,
      fechaVencimiento: lote.fechaVencimiento ?? '',
    });
    this.visible.set(true);
  }

  protected async guardar(): Promise<void> {
    const lote = this.editado();
    this.formulario.markAllAsTouched();
    if (!lote || this.formulario.invalid) return;
    const { codigo, fechaVencimiento } = this.formulario.getRawValue();
    const listo = await this.edicion.ejecutar(
      () =>
        firstValueFrom(
          this.api.modificarLote(
            lote.id,
            { codigo: codigo.trim(), fechaVencimiento: fechaVencimiento || null },
            { headers: conVersion(lote.version) },
          ),
        ),
      { formulario: this.formulario },
    );
    const rechazo = this.edicion.rechazo();
    // La versión también cambia con cada movimiento del lote: se vuelve a abrir con los datos actuales
    const cambio = rechazo?.problema.status === 412;
    if (!listo && !cambio) return;
    this.visible.set(false);
    if (cambio) this.cambio.rechazo.set(rechazo);
    this.consulta.recargar();
  }

  protected async desactivar({ id }: Lote): Promise<void> {
    await this.cambio.ejecutar(() => firstValueFrom(this.api.desactivarLote(id)));
    this.consulta.recargar();
  }
}
