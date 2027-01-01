import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  untracked,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule, Validators } from '@angular/forms';
import { map, startWith, switchMap } from 'rxjs';
import { InputText } from 'primeng/inputtext';
import { consultar } from '../../core/graphql/consulta';
import { Inventario_ProductoDocument } from '../../graphql/inventario-movimiento.generated';
import { Campo } from '../../ui/campo';
import { CampoNumerico } from '../../ui/campo-numerico';
import { formatearCantidad } from '../../ui/cantidad.pipe';
import { restarDecimales } from '../../ui/decimal';
import { FalloCarga } from '../../ui/fallo-carga';
import { fechaLarga } from '../../ui/fechas';
import { Selector } from '../../ui/selector';
import { Opciones } from '../opciones';
import { Linea, LOTE_NUEVO, TipoRegistro } from './movimiento.formulario';

/** Una línea de "Registrar movimiento": producto, unidad, cantidad y lote, con lo que hay en el almacén. */
@Component({
  selector: 'sv-linea-movimiento',
  imports: [ReactiveFormsModule, InputText, Campo, CampoNumerico, FalloCarga, Selector],
  templateUrl: './linea-movimiento.html',
  styleUrl: './linea-movimiento.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LineaMovimiento {
  readonly linea = input.required<Linea>();
  readonly tipo = input.required<TipoRegistro>();
  readonly motivo = input('');
  readonly almacenId = input.required<string>();
  readonly numero = input.required<number>();
  readonly quitable = input(false);
  readonly quitar = output();

  protected readonly opciones = inject(Opciones);
  protected readonly nuevo = LOTE_NUEVO;

  private readonly valor = toSignal(
    toObservable(this.linea).pipe(
      switchMap((linea) =>
        linea.valueChanges.pipe(
          startWith(null),
          map(() => linea.getRawValue()),
        ),
      ),
    ),
  );
  private readonly productoId = computed(() => this.valor()?.productoId?.id ?? '');
  protected readonly loteId = computed(() => this.valor()?.loteId ?? '');
  protected readonly consulta = consultar(Inventario_ProductoDocument, () => {
    const productoId = this.productoId();
    const establecimientoId = this.almacenId();
    return productoId && establecimientoId ? { productoId, establecimientoId } : undefined;
  });
  /** Al cambiar el producto o el almacén, `datos` conserva los anteriores hasta que llegan los nuevos. */
  private readonly vigente = computed(() =>
    this.consulta.cargando() ? undefined : this.consulta.datos(),
  );
  private readonly producto = computed(() => {
    const producto = this.vigente()?.producto;
    return producto?.id === this.productoId() ? producto : undefined;
  });
  protected readonly unidades = computed(() => this.producto()?.unidades ?? []);
  protected readonly conLotes = computed(() => this.producto()?.controlaLotes ?? false);

  protected readonly lotes = computed(() => {
    const datos = this.vigente();
    if (!datos || !this.conLotes()) return [];
    const esSalida = ['RETIRO', 'TRANSFERENCIA'].includes(this.tipo());
    // Un vencido solo sale con el motivo "Vencimiento" (INV-R4)
    const vencidos = this.tipo() === 'RETIRO' && this.motivo() === 'VENCIMIENTO';
    return [...datos.activos.items, ...datos.inactivos.items]
      .map((lote) => ({
        ...lote,
        disponible: restarDecimales(lote.fisicoBase, lote.reservadoBase) ?? '0',
      }))
      .filter(
        ({ disponible, situacion }) =>
          !esSalida ||
          (disponible !== '0' && (vencidos ? situacion === 'VENCIDO' : situacion !== 'VENCIDO')),
      )
      .map(({ id, codigo, fechaVencimiento, fisicoBase, disponible, activo }) => ({
        id,
        fisicoBase,
        disponible,
        texto: [
          codigo,
          fechaVencimiento ? `vence ${fechaLarga(fechaVencimiento)}` : 'sin vencimiento',
          activo ? '' : 'inactivo',
        ]
          .filter(Boolean)
          .join(' · '),
      }));
  });
  /** Se elige el lote; si no, el servicio reparte la salida por orden y vencimiento (R275). */
  protected readonly exigeLote = computed(
    () =>
      ['INGRESO_LIBRE', 'AJUSTE'].includes(this.tipo()) ||
      (this.tipo() === 'RETIRO' && this.motivo() === 'VENCIMIENTO'),
  );

  protected readonly ayuda = computed(() => {
    const producto = this.producto();
    if (!producto) return '';
    const lote = this.lotes().find(({ id }) => id === this.loteId());
    const base = producto.unidades.find(({ esBase }) => esBase)?.unidadMedida.abreviatura ?? '';
    return this.tipo() === 'AJUSTE'
      ? `En el sistema: ${formatearCantidad(lote?.fisicoBase ?? producto.existencias?.fisicoBase ?? '0')} ${base}`
      : `Disponible: ${formatearCantidad(lote?.disponible ?? producto.existencias?.disponibleBase ?? '0')} ${base}`;
  });

  constructor() {
    // Un conteo admite 0 y los demás no: el campo ya tiene esa regla cuando se vuelve a validar
    afterRenderEffect(() => {
      this.tipo();
      const { cantidad } = this.linea().controls;
      untracked(() => {
        cantidad.updateValueAndValidity();
      });
    });
    // La unidad y el lote son de este producto en este almacén: con otros, se vuelven a elegir
    effect(() => {
      const unidades = this.unidades();
      const controles = this.linea().controls;
      untracked(() => {
        if (unidades.some(({ id }) => id === controles.productoUnidadId.value)) return;
        const base = unidades.find(({ esBase }) => esBase) ?? unidades[0];
        controles.productoUnidadId.setValue(base?.id ?? '');
      });
    });
    effect(() => {
      const lotes = this.lotes();
      const conLotes = this.conLotes();
      const exige = this.exigeLote();
      const esIngreso = this.tipo() === 'INGRESO_LIBRE';
      const elegido = this.loteId();
      const { loteId, loteNuevo, costoUnitario } = this.linea().controls;
      untracked(() => {
        loteId.setValidators(conLotes && exige ? Validators.required : null);
        const existe = lotes.some(({ id }) => id === elegido);
        if (elegido && !existe && !(conLotes && esIngreso && elegido === LOTE_NUEVO)) {
          loteId.setValue('');
        } else {
          loteId.updateValueAndValidity();
        }
        if (conLotes && esIngreso && loteId.value === LOTE_NUEVO) loteNuevo.enable();
        else loteNuevo.disable();
        if (esIngreso) costoUnitario.enable();
        else costoUnitario.disable();
      });
    });
  }
}
