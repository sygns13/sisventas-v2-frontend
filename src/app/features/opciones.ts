import { inject, Injectable } from '@angular/core';
import type { TypedDocumentNode } from '@graphql-typed-document-node/core';
import { Apollo } from 'apollo-angular';
import { firstValueFrom } from 'rxjs';
import {
  Catalogo_CategoriasDocument,
  Catalogo_CategoriasQueryVariables,
  Catalogo_MarcasDocument,
  Catalogo_PresentacionesDocument,
  Catalogo_UnidadesDocument,
} from '../graphql/maestros.generated';
import {
  Productos_BuscarDocument,
  Productos_ElegidoDocument,
} from '../graphql/productos.generated';
import type { Buscar, Opcion } from '../ui/selector';

export interface OpcionUnidad extends Opcion {
  readonly factorSugerido: string | null;
}

interface Pagina<T> {
  readonly maestros: { readonly total: number; readonly items: readonly T[] };
}
type Listado<T> = TypedDocumentNode<Pagina<T>, Catalogo_CategoriasQueryVariables>;

const TAMANO_MAXIMO = 100;
/** Consultas a la vez al traducir ids de productos. */
const LOTE = 10;

/** Opciones activas de los selectores (`sv-selector`), buscadas en el servidor. */
@Injectable({ providedIn: 'root' })
export class Opciones {
  private readonly apollo = inject(Apollo);

  readonly categorias: Buscar = (texto) => this.buscar(Catalogo_CategoriasDocument, texto);
  readonly marcas: Buscar = (texto) => this.buscar(Catalogo_MarcasDocument, texto);
  readonly presentaciones: Buscar = (texto) => this.buscar(Catalogo_PresentacionesDocument, texto);

  readonly unidades = async (texto: string): Promise<readonly OpcionUnidad[]> => {
    const { items } = await this.pagina(Catalogo_UnidadesDocument, {
      buscar: texto || null,
      activo: true,
    });
    return items.map(({ id, nombre, abreviatura, factorSugerido }) => ({
      id,
      nombre,
      detalle: abreviatura,
      factorSugerido,
    }));
  };

  readonly productos: Buscar = async (texto) => {
    const { productos } = await this.leer(Productos_BuscarDocument, { buscar: texto || null });
    return productos.items.map(({ id, nombre, codigo }) => ({ id, nombre, detalle: codigo }));
  };

  /** Nombres de los ids de una promoción, en su orden. Uno que ya no se encuentra conserva su id. */
  async nombrar(
    tipo: 'productos' | 'categorias' | 'marcas',
    ids: readonly string[],
  ): Promise<readonly Opcion[]> {
    const nombres = new Map<string, Opcion>();
    if (tipo === 'productos') {
      for (let i = 0; i < ids.length; i += LOTE) {
        const lote = ids
          .slice(i, i + LOTE)
          .map((id) => this.leer(Productos_ElegidoDocument, { id }));
        for (const { producto } of await Promise.all(lote)) {
          if (producto) {
            const { id, nombre, codigo } = producto;
            nombres.set(id, { id, nombre, detalle: codigo });
          }
        }
      }
    } else {
      const documento: Listado<Opcion> =
        tipo === 'categorias' ? Catalogo_CategoriasDocument : Catalogo_MarcasDocument;
      for (let pagina = 0; ids.some((id) => !nombres.has(id)); pagina++) {
        const { items } = await this.pagina(documento, { pagina, tamano: TAMANO_MAXIMO });
        for (const { id, nombre } of items) nombres.set(id, { id, nombre });
        if (items.length < TAMANO_MAXIMO) break;
      }
    }
    return ids.map((id) => nombres.get(id) ?? { id, nombre: 'No encontrado' });
  }

  private async buscar(documento: Listado<Opcion>, texto: string): Promise<readonly Opcion[]> {
    const { items } = await this.pagina(documento, { buscar: texto || null, activo: true });
    return items.map(({ id, nombre }) => ({ id, nombre }));
  }

  private async pagina<T>(documento: Listado<T>, variables: Catalogo_CategoriasQueryVariables) {
    return (await this.leer(documento, variables)).maestros;
  }

  private async leer<T, V extends Record<string, unknown>>(
    documento: TypedDocumentNode<T, V>,
    variables: V,
  ): Promise<T> {
    const { data } = await firstValueFrom(
      this.apollo.query<T, V>({
        query: documento,
        variables,
        fetchPolicy: 'network-only',
      }),
    );
    if (!data) throw new Error('Respuesta sin datos');
    return data;
  }
}
