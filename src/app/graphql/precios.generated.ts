import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';
/** Internal type. DO NOT USE DIRECTLY. */
type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
/** Internal type. DO NOT USE DIRECTLY. */
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
export type EstadoPromocion =
  | 'ACTIVA'
  | 'PAUSADA'
  | 'PROGRAMADA'
  | 'VENCIDA';

export type TipoBeneficio =
  | 'MONTO_UNITARIO'
  | 'PORCENTAJE';

export type TipoPromocion =
  | 'CATEGORIA'
  | 'COMBO'
  | 'MARCA'
  | 'PRODUCTO'
  | 'VOLUMEN';

export type Precios_ListasQueryVariables = Exact<{
  activo?: boolean | null | undefined;
}>;


export type Precios_ListasQuery = { listasPrecios: Array<{ id: string, nombre: string, moneda: string, incluyeImpuesto: boolean, predeterminada: boolean, vigenteDesde: string, vigenteHasta: string | null, establecimientoIds: Array<string>, activo: boolean, version: number }>, establecimientos: Array<{ id: string, nombre: string }> };

export type Promociones_ListadoQueryVariables = Exact<{
  estado?: EstadoPromocion | null | undefined;
}>;


export type Promociones_ListadoQuery = { promociones: Array<{ id: string, nombre: string, tipo: TipoPromocion, aplicaA: string, vigenteDesde: string, vigenteHasta: string, estado: EstadoPromocion, version: number, beneficio: { tipo: TipoBeneficio, valor: string } }> };


export const Precios_ListasDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"Precios_Listas"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"activo"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"listasPrecios"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"activo"},"value":{"kind":"Variable","name":{"kind":"Name","value":"activo"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"nombre"}},{"kind":"Field","name":{"kind":"Name","value":"moneda"}},{"kind":"Field","name":{"kind":"Name","value":"incluyeImpuesto"}},{"kind":"Field","name":{"kind":"Name","value":"predeterminada"}},{"kind":"Field","name":{"kind":"Name","value":"vigenteDesde"}},{"kind":"Field","name":{"kind":"Name","value":"vigenteHasta"}},{"kind":"Field","name":{"kind":"Name","value":"establecimientoIds"}},{"kind":"Field","name":{"kind":"Name","value":"activo"}},{"kind":"Field","name":{"kind":"Name","value":"version"}}]}},{"kind":"Field","name":{"kind":"Name","value":"establecimientos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"nombre"}}]}}]}}]} as unknown as DocumentNode<Precios_ListasQuery, Precios_ListasQueryVariables>;
export const Promociones_ListadoDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"Promociones_Listado"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"estado"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"EstadoPromocion"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"promociones"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"estado"},"value":{"kind":"Variable","name":{"kind":"Name","value":"estado"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"nombre"}},{"kind":"Field","name":{"kind":"Name","value":"tipo"}},{"kind":"Field","name":{"kind":"Name","value":"aplicaA"}},{"kind":"Field","name":{"kind":"Name","value":"beneficio"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"tipo"}},{"kind":"Field","name":{"kind":"Name","value":"valor"}}]}},{"kind":"Field","name":{"kind":"Name","value":"vigenteDesde"}},{"kind":"Field","name":{"kind":"Name","value":"vigenteHasta"}},{"kind":"Field","name":{"kind":"Name","value":"estado"}},{"kind":"Field","name":{"kind":"Name","value":"version"}}]}}]}}]} as unknown as DocumentNode<Promociones_ListadoQuery, Promociones_ListadoQueryVariables>;