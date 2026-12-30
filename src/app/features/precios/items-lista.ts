import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormRecord, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom, map } from 'rxjs';
import { ButtonDirective } from 'primeng/button';
import { ItemsService } from '@api/precios/items/items.service';
import type { ItemDatos } from '@api/precios/modelo';
import { consultar } from '../../core/graphql/consulta';
import { Comando } from '../../core/http/comando';
import { Descargas } from '../../core/http/descargas';
import { ErrorApi } from '../../core/http/errores';
import { Permisos } from '../../core/sesion/permisos';
import { Precios_ItemsDocument, Precios_ItemsQuery } from '../../graphql/precios.generated';
import { Productos_ElegidoDocument } from '../../graphql/productos.generated';
import { Buscador } from '../../ui/buscador';
import { Campo } from '../../ui/campo';
import { CampoNumerico } from '../../ui/campo-numerico';
import { EncabezadoPagina } from '../../ui/encabezado-pagina';
import { FalloCarga } from '../../ui/fallo-carga';
import { ImportePipe } from '../../ui/importe.pipe';
import { ResumenProblema } from '../../ui/resumen-problema';
import { Opcion, Selector } from '../../ui/selector';
import { Celda, Columna, TablaPaginada } from '../../ui/tabla-paginada';
import { conTexto } from '../../ui/validadores';
import { Opciones } from '../opciones';

type Item = Precios_ItemsQuery['itemsLista']['items'][number];
/** Tope de `guardarItems`. */
const MAXIMO_CAMBIOS = 1000;

/** Precios de una lista (06-precios-promociones §7): se editan en la grilla y se guardan juntos. */
@Component({
  selector: 'sv-items-lista',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    ButtonDirective,
    Buscador,
    Campo,
    CampoNumerico,
    Celda,
    EncabezadoPagina,
    FalloCarga,
    ImportePipe,
    ResumenProblema,
    Selector,
    TablaPaginada,
  ],
  templateUrl: './items-lista.html',
  styleUrl: './items-lista.scss',
  host: { class: 'sv-pagina' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ItemsLista {
  readonly id = input.required<string>();

  private readonly api = inject(ItemsService);
  private readonly descargas = inject(Descargas);
  protected readonly opciones = inject(Opciones);
  protected readonly puedeEditar = inject(Permisos).puede('precios:editar');
  protected readonly tamano = 50;

  protected readonly busqueda = signal('');
  protected readonly categoria = signal('');
  protected readonly pagina = linkedSignal({
    source: () => [this.busqueda(), this.categoria()],
    computation: () => 0,
  });
  protected readonly consulta = consultar(Precios_ItemsDocument, () => ({
    listaId: this.id(),
    buscar: this.busqueda() || null,
    categoriaId: this.categoria() || null,
    pagina: this.pagina(),
    tamano: this.tamano,
  }));
  protected readonly lista = computed(() =>
    this.consulta.datos()?.listasPrecios.find(({ id }) => id === this.id()),
  );
  protected readonly columnas = computed<readonly Columna[]>(() => [
    { clave: 'producto', titulo: 'Producto', ancho: '34%' },
    { clave: 'unidad', titulo: 'Unidad' },
    {
      clave: 'valor',
      titulo: this.lista()?.incluyeImpuesto ? 'Precio con IGV' : 'Precio sin IGV',
      ancho: '180px',
      numerica: true,
    },
    // El otro precio lo calcula el servidor al guardar
    {
      clave: 'calculado',
      titulo: this.lista()?.incluyeImpuesto ? 'Sin IGV' : 'Con IGV',
      numerica: true,
    },
    ...(this.puedeEditar ? [{ clave: 'acciones', titulo: 'Acciones', numerica: true }] : []),
  ]);

  /** Precios de la grilla por unidad del producto. Se conservan al cambiar de página o de filtro. */
  protected readonly valores = new FormRecord<FormControl<string>>({});
  private readonly productoDe = new Map<string, string>();
  /** Cuántos precios cambiaron y no se guardaron, y cuántos de ellos no son válidos. */
  protected readonly cambios = toSignal(
    this.valores.events.pipe(
      map(() => {
        const cambiados = this.cambiados();
        const invalidos = cambiados.filter(([, control]) => control.invalid).length;
        return { total: cambiados.length, invalidos };
      }),
    ),
    { initialValue: { total: 0, invalidos: 0 } },
  );
  protected readonly comando = new Comando();

  protected readonly producto = new FormControl<Opcion | null>(null);
  protected readonly unidad = new FormControl('', { nonNullable: true, validators: conTexto });
  protected readonly valor = new FormControl('', { nonNullable: true, validators: conTexto });
  private readonly elegido = toSignal(this.producto.valueChanges, { initialValue: null });
  private readonly consultaProducto = consultar(Productos_ElegidoDocument, () => {
    const id = this.elegido()?.id;
    return id ? { id } : undefined;
  });
  protected readonly unidades = computed(() => {
    const producto = this.consultaProducto.datos()?.producto;
    return producto?.id === this.elegido()?.id ? (producto?.unidades ?? []) : [];
  });

  constructor() {
    effect(() => {
      for (const item of this.consulta.datos()?.itemsLista.items ?? []) this.anotar(item);
    });
  }

  protected async guardar(): Promise<void> {
    this.valores.markAllAsTouched();
    if (this.valores.invalid) return;
    const cambiados = this.cambiados().slice(0, MAXIMO_CAMBIOS);
    const items = cambiados.map(([id, { value }]) => ({
      productoId: this.productoDe.get(id) ?? '',
      productoUnidadId: id,
      valor: value,
    }));
    if (await this.enviar(items)) {
      for (const [, control] of cambiados) control.markAsPristine();
      this.valores.updateValueAndValidity(); // vuelve a contar los cambios
      this.consulta.recargar();
    }
  }

  protected async agregar(): Promise<void> {
    const producto = this.producto.value;
    for (const control of [this.producto, this.unidad, this.valor]) control.markAsTouched();
    if (!producto || this.unidad.invalid || this.valor.invalid) return;
    const productoUnidadId = this.unidad.value;
    const item = { productoId: producto.id, productoUnidadId, valor: this.valor.value };
    if (await this.enviar([item])) {
      for (const control of [this.producto, this.unidad, this.valor]) control.reset();
      this.valores.controls[productoUnidadId]?.markAsPristine();
      this.valores.updateValueAndValidity();
      this.consulta.recargar();
    }
  }

  protected async quitar({ id, productoUnidad }: Item): Promise<void> {
    if (await this.comando.ejecutar(() => firstValueFrom(this.api.quitarItem(this.id(), id)))) {
      this.valores.removeControl(productoUnidad.id);
      this.consulta.recargar();
    }
  }

  protected exportar(): Promise<boolean> {
    return this.comando.ejecutar(() =>
      this.descargas.guardar(`/api/precios/listas/${this.id()}/items.csv`, 'lista-de-precios.csv'),
    );
  }

  /** Lo que tiene el servidor, salvo en un precio que se está cambiando. */
  private anotar({ producto, productoUnidad: { id }, valor }: Item): void {
    const control = this.valores.controls[id];
    if (!control) {
      this.productoDe.set(id, producto.id);
      this.valores.addControl(
        id,
        new FormControl(valor, { nonNullable: true, validators: conTexto }),
      );
    } else if (control.pristine) {
      control.setValue(valor);
    }
  }

  private cambiados(): [string, FormControl<string>][] {
    return Object.entries(this.valores.controls).filter(([, control]) => control.dirty);
  }

  private enviar(items: ItemDatos[]): Promise<boolean> {
    return this.comando.ejecutar(async () => {
      try {
        await firstValueFrom(this.api.guardarItems(this.id(), { items }));
      } catch (error) {
        // "items[3].valor" no dice cuál es: el error va a su celda
        if (error instanceof ErrorApi) {
          for (const [campo, mensajes] of Object.entries(error.problema.errors ?? {})) {
            const item = items[Number(/^items\[(\d+)\]/.exec(campo)?.[1])];
            const control = item && this.valores.controls[item.productoUnidadId];
            control?.setErrors({ servidor: [...mensajes] });
          }
        }
        throw error;
      }
    });
  }
}
