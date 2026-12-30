import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { debounceTime, map } from 'rxjs';
import { ButtonDirective } from 'primeng/button';
import { Contexto } from '../../core/contexto/contexto';
import { consultar } from '../../core/graphql/consulta';
import { Productos_ElegidoDocument } from '../../graphql/productos.generated';
import { Promociones_SimularDocument } from '../../graphql/promociones.generated';
import { Campo } from '../../ui/campo';
import { CampoNumerico } from '../../ui/campo-numerico';
import { formatearDecimal, restarDecimales } from '../../ui/decimal';
import { FalloCarga } from '../../ui/fallo-carga';
import { ImportePipe } from '../../ui/importe.pipe';
import { Opcion, Selector } from '../../ui/selector';
import { Opciones } from '../opciones';
import { condicion } from './reglas';

/** Por qué no hay precio (`extensions.code` del simulador). */
const MOTIVOS: Record<string, string> = {
  SIN_PRECIO: 'Esta unidad no tiene precio en la lista que rige aquí.',
  SIN_TASA_VIGENTE: 'No hay una tasa de IGV vigente. Revísala en Configuración › Impuestos.',
  AFECTACION_NO_SOPORTADA: 'La afectación de IGV de este producto aún no se puede calcular.',
  PRODUCTO_INACTIVO: 'El producto está inactivo.',
};

export interface Ejemplo {
  readonly producto: Opcion;
  readonly cantidad: string;
  readonly otros: readonly Opcion[];
}

/** Simulador de precio (H-PRE-05): calcula el servidor con el motor de la venta; aquí solo se muestra. */
@Component({
  selector: 'sv-simulador',
  imports: [
    ReactiveFormsModule,
    ButtonDirective,
    Campo,
    CampoNumerico,
    FalloCarga,
    ImportePipe,
    Selector,
  ],
  templateUrl: './simulador.html',
  styleUrl: './simulador.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Simulador {
  protected readonly contexto = inject(Contexto);
  protected readonly opciones = inject(Opciones);

  protected readonly producto = new FormControl<Opcion | null>(null);
  protected readonly cantidad = new FormControl('1', { nonNullable: true });
  protected readonly otros = new FormControl<readonly Opcion[]>([], { nonNullable: true });

  private readonly elegido = toSignal(this.producto.valueChanges, { initialValue: null });
  private readonly pedida = toSignal(
    this.cantidad.valueChanges.pipe(
      debounceTime(250),
      map((valor) => (this.cantidad.valid ? valor : '')),
    ),
    { initialValue: '1' },
  );
  private readonly acompanan = toSignal(this.otros.valueChanges, { initialValue: [] });
  private readonly establecimientoId = computed(() => this.contexto.establecimiento()?.id ?? null);

  private readonly consultaProducto = consultar(Productos_ElegidoDocument, () => {
    const id = this.elegido()?.id;
    return id ? { id, establecimientoId: this.establecimientoId() } : undefined;
  });
  private readonly datosProducto = computed(() => {
    const producto = this.consultaProducto.datos()?.producto;
    return producto?.id === this.elegido()?.id ? producto : undefined;
  });
  protected readonly unidades = computed(() => this.datosProducto()?.unidades ?? []);
  protected readonly unidadId = linkedSignal(
    () => (this.unidades().find(({ esBase }) => esBase) ?? this.unidades()[0])?.id,
  );

  protected readonly simulacion = consultar(Promociones_SimularDocument, () => {
    const producto = this.datosProducto();
    const productoUnidadId = this.unidadId();
    const cantidad = this.pedida();
    if (!producto || !productoUnidadId || !cantidad) return undefined;
    return {
      datos: {
        productoId: producto.id,
        productoUnidadId,
        cantidad,
        otrosProductoIds: this.acompanan()
          .map(({ id }) => id)
          .filter((id) => id !== producto.id),
        establecimientoId: this.establecimientoId(),
      },
    };
  });
  protected readonly resultado = computed(() =>
    this.datosProducto() && this.pedida() ? this.simulacion.datos()?.simular : undefined,
  );
  protected readonly motivo = computed(() => {
    const [codigo] = this.simulacion.codigos();
    return codigo && this.resultado() === null
      ? (MOTIVOS[codigo] ?? 'No se puede calcular el precio de este producto.')
      : null;
  });
  /** La que se aplicó o, si ninguna, la que alcanza al producto y su condición. */
  protected readonly regla = computed(() => {
    const aplicada = this.resultado()?.promocion;
    if (aplicada) return { nombre: aplicada.nombre, texto: `Cumple: ${condicion(aplicada)}.` };
    const vigente = this.datosProducto()?.promocionVigente;
    return vigente
      ? { nombre: vigente.nombre, texto: `No cumple. Se aplica si: ${condicion(vigente)}.` }
      : null;
  });
  protected readonly tasa = computed(() => formatearDecimal(this.resultado()?.tasaIgv ?? '0'));

  /** Carga un caso, p. ej. el de la promoción que se acaba de guardar. */
  mostrar({ producto, cantidad, otros }: Ejemplo): void {
    this.otros.setValue(otros);
    this.cantidad.setValue(cantidad);
    this.producto.setValue(producto);
    this.recargar();
  }

  recargar(): void {
    this.consultaProducto.recargar();
    this.simulacion.recargar();
  }

  protected sumar(paso: 1 | -1): void {
    const { value, valid } = this.cantidad;
    const suma = valid && value ? restarDecimales(value, String(-paso)) : '1';
    if (suma && Number(suma) > 0) this.cantidad.setValue(suma);
  }
}
