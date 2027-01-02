import { computed, inject, Injectable, linkedSignal } from '@angular/core';
import { Contexto } from '../../core/contexto/contexto';
import { consultar } from '../../core/graphql/consulta';
import { Permisos } from '../../core/sesion/permisos';
import { Inventario_ContextoDocument } from '../../graphql/inventario.generated';
import type { Seccion } from '../../ui/secciones';

export interface Almacen {
  readonly id: string;
  readonly nombre: string;
  readonly activo: boolean;
}

/**
 * Almacén que muestran las pantallas de Inventario: empieza en el establecimiento en uso y no lo cambia. Cada usuario ve y
 * mueve los suyos (H-INV-11); sin ninguno, solo Reportes ve todos, para leer. Lo comparte el área (rutas).
 */
@Injectable()
export class Almacenes {
  private readonly contexto = inject(Contexto);
  private readonly permisos = inject(Permisos);
  private readonly consulta = consultar(Inventario_ContextoDocument, () => ({}));
  readonly fallo = this.consulta.fallo;

  /** Todos los de la empresa, también los inactivos. */
  readonly todos = computed<readonly Almacen[]>(
    () => this.consulta.datos()?.establecimientos ?? [],
  );
  private readonly asignados = computed<readonly Almacen[]>(() =>
    this.contexto.establecimientos().map(({ id, nombre }) => ({ id, nombre, activo: true })),
  );
  readonly visibles = computed<readonly Almacen[]>(() =>
    this.asignados().length === 0 && this.permisos.leeTodos()
      ? this.todos().filter(({ activo }) => activo)
      : this.asignados(),
  );
  readonly sinAsignar = computed(() => this.asignados().length === 0 && !this.permisos.leeTodos());
  /**
   * De un inactivo solo sale o entra stock por transferencia (R175, R176). Van todos: `misEstablecimientos` no trae los
   * inactivos del usuario, y el servicio rechaza los ajenos.
   */
  readonly origenes = computed<readonly Almacen[]>(() => [
    ...this.visibles(),
    ...this.todos().filter(({ activo }) => !activo),
  ]);

  /** Cadena vacía mientras no se sabe cuál. */
  readonly elegidoId = linkedSignal<readonly Almacen[], string>({
    source: this.visibles,
    computation: (visibles, previo) => {
      const preferidos = [previo?.value, this.contexto.establecimiento()?.id];
      const elegido = preferidos.find((id) => visibles.some((a) => a.id === id));
      return elegido ?? visibles[0]?.id ?? '';
    },
  });

  readonly puedeMover = computed(
    () => this.permisos.puede('inventario:movimientos') && this.asignados().length > 0,
  );
  readonly inicializando = computed(
    () => this.consulta.datos()?.estadoInventario === 'INICIALIZANDO',
  );
  readonly secciones = computed<readonly Seccion[]>(() => [
    { etiqueta: 'Stock', ruta: '/inventario' },
    { etiqueta: 'Lotes', ruta: '/inventario/lotes' },
    { etiqueta: 'Kardex', ruta: '/inventario/kardex' },
    { etiqueta: 'Transferencias', ruta: '/inventario/transferencias' },
    ...(this.inicializando()
      ? [{ etiqueta: 'Conteo inicial', ruta: '/inventario/conteo-inicial' }]
      : []),
  ]);

  esMio(id: string): boolean {
    return this.asignados().some((a) => a.id === id);
  }

  recargar(): void {
    this.consulta.recargar();
  }
}
