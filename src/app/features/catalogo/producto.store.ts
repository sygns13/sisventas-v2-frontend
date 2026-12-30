import { Location } from '@angular/common';
import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Producto } from '@api/catalogo/modelo';
import { ProductosService } from '@api/catalogo/productos/productos.service';
import { ItemsService } from '@api/precios/items/items.service';
import { consultar } from '../../core/graphql/consulta';
import { Comando, Intento } from '../../core/http/comando';
import { ErrorApi } from '../../core/http/errores';
import { conVersion } from '../../core/http/idempotencia';
import { Permisos } from '../../core/sesion/permisos';
import {
  Producto_DetalleDocument,
  Producto_OpcionesDocument,
  Producto_PreciosDocument,
} from '../../graphql/producto.generated';
import {
  ajustarImpuestos,
  anotarIds,
  crearFormulario,
  leerDatos,
  leerUnidades,
  llenar,
} from './producto.formulario';

/**
 * Alta y edición de un producto. Son hasta tres comandos (datos, unidades y precios; 04-catalogo design §6.2): cada uno
 * que termina queda anotado, y al reintentar solo se envía lo que falta.
 */
@Injectable()
export class ProductoStore {
  private readonly productos = inject(ProductosService);
  private readonly items = inject(ItemsService);
  private readonly ubicacion = inject(Location);
  private readonly permisos = inject(Permisos);
  readonly puedeEditar = this.permisos.puede('catalogo:editar');
  readonly puedePrecios = this.puedeEditar && this.permisos.puede('precios:editar');

  readonly id = signal<string | null>(null);
  readonly formulario = crearFormulario();
  readonly comando = new Comando();
  readonly guardado = signal(false);
  /** El producto se guardó, pero sus precios no. */
  readonly sinPrecio = signal(false);
  private readonly intento = new Intento();
  /** Creado en esta pantalla, aunque falten sus precios. */
  private creado: string | null = null;
  private version = 0;
  /** Lo que ya tiene el servidor. */
  private previo = { datos: '', unidades: '' };
  private precios = new Map<string, string>();

  readonly opciones = consultar(Producto_OpcionesDocument, () => ({}));
  readonly detalle = consultar(Producto_DetalleDocument, () => {
    const id = this.id();
    return id ? { id } : undefined;
  });
  readonly producto = computed(() => this.detalle.datos()?.producto);
  readonly noExiste = computed(() => this.detalle.datos()?.producto === null);
  readonly lista = computed(() =>
    this.opciones.datos()?.listasPrecios.find(({ predeterminada }) => predeterminada),
  );
  private readonly consultaPrecios = consultar(Producto_PreciosDocument, () => {
    const id = this.id();
    const listaId = this.lista()?.id;
    return id && listaId ? { id, listaId } : undefined;
  });
  /** Precio que calcula el servidor para cada unidad, por su id. */
  readonly calculados = computed(
    () =>
      new Map(
        this.consultaPrecios.datos()?.producto?.unidades.map(({ id, precio }) => [id, precio]),
      ),
  );

  constructor() {
    if (!this.puedeEditar) this.formulario.disable();
    effect(() => {
      const producto = this.producto();
      if (!producto) return;
      untracked(() => {
        llenar(this.formulario, producto);
        this.anotar(producto.version);
        this.anotarPrecios();
        if (!this.puedeEditar) this.formulario.disable();
      });
    });
    effect(() => {
      this.calculados();
      untracked(() => {
        this.anotarPrecios();
      });
    });
  }

  async guardar(): Promise<boolean> {
    this.guardado.set(false);
    this.sinPrecio.set(false);
    if (!this.preciosCompletos()) return false;
    const listo = await this.comando.ejecutar(() => this.enviar(), {
      formulario: this.formulario,
      recargar: () => {
        this.recargar();
      },
    });
    if (listo) {
      this.guardado.set(true);
      this.recargar();
    }
    return listo;
  }

  async alternarActivo(): Promise<void> {
    const producto = this.producto();
    if (!producto) return;
    const { id, activo } = producto;
    this.guardado.set(false);
    const listo = await this.comando.ejecutar(() =>
      firstValueFrom(
        activo ? this.productos.desactivarProducto(id) : this.productos.activarProducto(id),
      ),
    );
    if (listo) this.recargar();
  }

  ajustarImpuestos(): void {
    ajustarImpuestos(this.formulario);
  }

  private recargar(): void {
    this.id.set(this.id() ?? this.creado);
    this.detalle.recargar();
    this.consultaPrecios.recargar();
  }

  private async enviar(): Promise<void> {
    const datos = leerDatos(this.formulario);
    const unidades = leerUnidades(this.formulario);
    const id = this.id() ?? this.creado;
    if (!id) {
      const creado = await this.intento.enviar({ ...datos, unidades }, (cuerpo, o) =>
        this.productos.crearProducto(cuerpo, o),
      );
      // `id` espera a los precios: al cambiar, se relee el producto y se perderían los que faltan guardar
      this.creado = creado.id;
      this.aceptar(creado);
      this.ubicacion.replaceState(`/catalogo/productos/${creado.id}`); // F5 abre el producto creado
      return this.enviarPrecios(creado.id);
    }
    if (JSON.stringify(datos) !== this.previo.datos) {
      const { version } = await firstValueFrom(
        this.productos.modificarProducto(id, datos, { headers: conVersion(this.version) }),
      );
      this.version = version;
      this.previo.datos = JSON.stringify(datos);
    }
    if (JSON.stringify(unidades) !== this.previo.unidades) {
      const opciones = { headers: conVersion(this.version) };
      this.aceptar(
        await firstValueFrom(this.productos.reemplazarUnidadesProducto(id, { unidades }, opciones)),
      );
    }
    return this.enviarPrecios(id);
  }

  private aceptar(producto: Producto): void {
    anotarIds(this.formulario, producto);
    this.anotar(producto.version);
  }

  private anotar(version: number): void {
    this.version = version;
    this.previo = {
      datos: JSON.stringify(leerDatos(this.formulario)),
      unidades: JSON.stringify(leerUnidades(this.formulario)),
    };
  }

  private async enviarPrecios(productoId: string): Promise<void> {
    const lista = this.lista();
    const cambios = this.formulario.controls.unidades.controls
      .map(({ controls }, fila) => ({ fila, id: controls.id.value, valor: controls.valor.value }))
      .filter(({ id, valor }) => valor !== '' && valor !== this.precios.get(id));
    if (!lista || !this.puedePrecios || cambios.length === 0) return;
    const items = cambios.map(({ id, valor }) => ({ productoId, productoUnidadId: id, valor }));
    try {
      await firstValueFrom(this.items.guardarItems(lista.id, { items }));
      for (const { id, valor } of cambios) this.precios.set(id, valor);
    } catch (error) {
      this.sinPrecio.set(true);
      if (!(error instanceof ErrorApi)) throw error;
      // "items[0].valor" es el precio de la fila que se envió primero
      const errores = Object.entries(error.problema.errors ?? {}).map(([campo, mensajes]) => [
        campo.replace(
          /^items\[(\d+)\]\.valor$/,
          (_, n: string) => `unidades[${cambios[Number(n)]?.fila ?? 0}].valor`,
        ),
        mensajes,
      ]);
      throw new ErrorApi({
        ...error.problema,
        errors: Object.fromEntries(errores) as Record<string, readonly string[]>,
      });
    }
  }

  /** Este formulario pone y cambia precios; no los quita: un campo vaciado no puede pasar por guardado. */
  private preciosCompletos(): boolean {
    let completos = true;
    for (const { controls } of this.formulario.controls.unidades.controls) {
      if (controls.valor.value !== '' || !this.precios.has(controls.id.value)) continue;
      controls.valor.setErrors({ servidor: ['Para quitar este precio, abre su lista.'] });
      controls.valor.markAsTouched();
      completos = false;
    }
    return completos;
  }

  /** Precio propio de cada unidad, en la base de la lista. Uno derivado por factor no es suyo. */
  private anotarPrecios(): void {
    const lista = this.lista();
    this.precios = new Map();
    for (const { controls } of this.formulario.controls.unidades.controls) {
      const precio = this.calculados().get(controls.id.value);
      const propio = precio && !precio.derivado ? precio : null;
      const valor =
        (lista?.incluyeImpuesto ? propio?.precioConImpuesto : propio?.valorUnitario) ?? '';
      if (valor) this.precios.set(controls.id.value, valor);
      if (controls.valor.pristine) controls.valor.setValue(valor);
      if (!this.puedePrecios) controls.valor.disable();
    }
  }
}
