import { inject } from '@angular/core';
import type { TypedDocumentNode } from '@graphql-typed-document-node/core';
import type { Observable } from 'rxjs';
import { CategoriasService } from '@api/catalogo/categorias/categorias.service';
import { MarcasService } from '@api/catalogo/marcas/marcas.service';
import type { MaestroDatos, UnidadMedidaDatos } from '@api/catalogo/modelo';
import { PresentacionesService } from '@api/catalogo/presentaciones/presentaciones.service';
import { UnidadesMedidaService } from '@api/catalogo/unidades-medida/unidades-medida.service';
import {
  Catalogo_CategoriasDocument,
  Catalogo_CategoriasQueryVariables,
  Catalogo_MarcasDocument,
  Catalogo_PresentacionesDocument,
  Catalogo_UnidadesDocument,
} from '../../graphql/maestros.generated';

export type Recurso = 'categorias' | 'marcas' | 'presentaciones' | 'unidades';

export interface Maestro {
  readonly id: string;
  readonly nombre: string;
  readonly activo: boolean;
  readonly version: number;
  readonly abreviatura?: string;
  readonly codigoSunat?: string;
  readonly factorSugerido?: string | null;
}

export interface PaginaMaestros {
  readonly maestros: { readonly total: number; readonly items: readonly Maestro[] };
}

interface Cabeceras {
  readonly headers: Record<string, string>;
}

/** Comandos de un maestro. Los datos de una unidad llevan además su código SUNAT. */
export interface ComandosMaestro {
  crear(datos: MaestroDatos | UnidadMedidaDatos, opciones: Cabeceras): Observable<unknown>;
  modificar(
    id: string,
    datos: MaestroDatos | UnidadMedidaDatos,
    opciones: Cabeceras,
  ): Observable<unknown>;
  activar(id: string): Observable<unknown>;
  desactivar(id: string): Observable<unknown>;
}

export interface Definicion {
  readonly titulo: string;
  readonly nuevo: string;
  readonly editar: string;
  readonly documento: TypedDocumentNode<PaginaMaestros, Catalogo_CategoriasQueryVariables>;
}

export const DEFINICIONES: Record<Recurso, Definicion> = {
  categorias: {
    titulo: 'Categorías',
    nuevo: 'Nueva categoría',
    editar: 'Editar categoría',
    documento: Catalogo_CategoriasDocument,
  },
  marcas: {
    titulo: 'Marcas',
    nuevo: 'Nueva marca',
    editar: 'Editar marca',
    documento: Catalogo_MarcasDocument,
  },
  presentaciones: {
    titulo: 'Presentaciones',
    nuevo: 'Nueva presentación',
    editar: 'Editar presentación',
    documento: Catalogo_PresentacionesDocument,
  },
  unidades: {
    titulo: 'Unidades de medida',
    nuevo: 'Nueva unidad de medida',
    editar: 'Editar unidad de medida',
    documento: Catalogo_UnidadesDocument,
  },
};

/** En contexto de inyección. */
export function comandosDe(recurso: Recurso): ComandosMaestro {
  switch (recurso) {
    case 'categorias': {
      const api = inject(CategoriasService);
      return {
        crear: (datos, o) => api.crearCategoria(datos, o),
        modificar: (id, datos, o) => api.modificarCategoria(id, datos, o),
        activar: (id) => api.activarCategoria(id),
        desactivar: (id) => api.desactivarCategoria(id),
      };
    }
    case 'marcas': {
      const api = inject(MarcasService);
      return {
        crear: (datos, o) => api.crearMarca(datos, o),
        modificar: (id, datos, o) => api.modificarMarca(id, datos, o),
        activar: (id) => api.activarMarca(id),
        desactivar: (id) => api.desactivarMarca(id),
      };
    }
    case 'presentaciones': {
      const api = inject(PresentacionesService);
      return {
        crear: (datos, o) => api.crearPresentacion(datos, o),
        modificar: (id, datos, o) => api.modificarPresentacion(id, datos, o),
        activar: (id) => api.activarPresentacion(id),
        desactivar: (id) => api.desactivarPresentacion(id),
      };
    }
    case 'unidades': {
      const api = inject(UnidadesMedidaService);
      return {
        crear: (datos, o) => api.crearUnidadMedida(datos as UnidadMedidaDatos, o),
        modificar: (id, datos, o) => api.modificarUnidadMedida(id, datos as UnidadMedidaDatos, o),
        activar: (id) => api.activarUnidadMedida(id),
        desactivar: (id) => api.desactivarUnidadMedida(id),
      };
    }
  }
}
