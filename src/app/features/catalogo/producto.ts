import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ButtonDirective } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { Tab, TabList, TabPanel, TabPanels, Tabs } from 'primeng/tabs';
import { Campo } from '../../ui/campo';
import { CampoNumerico } from '../../ui/campo-numerico';
import { ChipEstado } from '../../ui/chip-estado';
import { EncabezadoPagina } from '../../ui/encabezado-pagina';
import { FalloCarga } from '../../ui/fallo-carga';
import { ImportePipe } from '../../ui/importe.pipe';
import { ResumenProblema } from '../../ui/resumen-problema';
import { Opcion, Selector } from '../../ui/selector';
import { Opciones, OpcionUnidad } from '../opciones';
import { elegirBase, FilaUnidad, filaUnidad } from './producto.formulario';
import { ProductoStore } from './producto.store';

type Pestana = 'datos' | 'unidades' | 'precio';

/** Nuevo y editar producto (04-catalogo §7). Sin `catalogo:editar`, solo lectura. */
@Component({
  selector: 'sv-producto',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    ButtonDirective,
    InputText,
    Tab,
    TabList,
    TabPanel,
    TabPanels,
    Tabs,
    Campo,
    CampoNumerico,
    ChipEstado,
    EncabezadoPagina,
    FalloCarga,
    ImportePipe,
    ResumenProblema,
    Selector,
  ],
  providers: [ProductoStore],
  templateUrl: './producto.html',
  styleUrl: './producto.scss',
  host: { class: 'sv-pagina' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaginaProducto {
  /** Id de la ruta; sin él, un producto nuevo. */
  readonly id = input<string>();
  protected readonly store = inject(ProductoStore);
  protected readonly opciones = inject(Opciones);
  protected readonly formulario = this.store.formulario;
  protected readonly unidades = this.formulario.controls.unidades;
  protected readonly pestana = signal<Pestana>('datos');
  protected readonly titulo = computed(
    () => this.store.producto()?.nombre ?? (this.id() ? 'Producto' : 'Nuevo producto'),
  );
  /** Las que calcula el motor de precios (R424) y la que ya tenga el producto. */
  protected readonly afectaciones = computed(() => {
    const actual = this.store.producto()?.afectacionIgv.codigo;
    return this.store.opciones
      .datos()
      ?.afectacionesIgv.filter(({ codigo }) => ['10', '20', '30', actual].includes(codigo));
  });
  /** Una tasa puede tener varias vigencias con el mismo nombre. */
  protected readonly tasas = computed(() => {
    const igv = this.store.opciones.datos()?.tasasImpuesto.filter((t) => t.codigoTributo === 'IGV');
    return [...new Set(igv?.map(({ nombre }) => nombre))];
  });

  constructor() {
    effect(() => {
      const id = this.id();
      if (id) this.store.id.set(id);
    });
  }

  protected agregarUnidad(): void {
    this.unidades.push(filaUnidad());
  }

  protected elegirBase(indice: number): void {
    elegirBase(this.formulario, indice);
  }

  /** Al asignar una unidad se propone su factor sugerido (H-CAT-02). */
  protected proponerFactor({ controls }: FilaUnidad, elegida: Opcion | null): void {
    const sugerido = (elegida as OpcionUnidad | null)?.factorSugerido;
    if (sugerido && !controls.esBase.value && !controls.factor.value) {
      controls.factor.setValue(sugerido);
    }
  }

  protected async guardar(): Promise<void> {
    this.formulario.markAllAsTouched();
    if (this.formulario.invalid || !(await this.store.guardar())) this.mostrarError();
  }

  /** Lleva a la pestaña del primer campo con error. */
  private mostrarError(): void {
    const { unidades, ...datos } = this.formulario.controls;
    if (Object.values(datos).some((control) => control.invalid)) this.pestana.set('datos');
    else if (
      unidades.controls.some(({ controls: c }) =>
        [c.unidadMedidaId, c.factor, c.codigoBarras].some((control) => control.invalid),
      )
    ) {
      this.pestana.set('unidades');
    } else if (unidades.invalid || this.store.sinPrecio()) this.pestana.set('precio');
  }
}
