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

export type SimulacionDatos = {
  /** En la unidad de venta; > 0. */
  cantidad: string;
  /** null = lista predeterminada y promociones de todos los establecimientos. */
  establecimientoId?: string | null | undefined;
  /** null = hoy (America/Lima). */
  fecha?: string | null | undefined;
  /** null = la que corresponda (H-PRE-01). */
  listaId?: string | null | undefined;
  /** Otros productos del pedido: solo cuentan para las promociones COMBO. */
  otrosProductoIds?: Array<string> | null | undefined;
  productoId: string;
  productoUnidadId: string;
};

export type TipoBeneficio =
  | 'MONTO_UNITARIO'
  | 'PORCENTAJE';

export type TipoPromocion =
  | 'CATEGORIA'
  | 'COMBO'
  | 'MARCA'
  | 'PRODUCTO'
  | 'VOLUMEN';

export type Promociones_ListadoQueryVariables = Exact<{
  estado?: EstadoPromocion | null | undefined;
}>;


export type Promociones_ListadoQuery = { promociones: Array<{ id: string, nombre: string, tipo: TipoPromocion, aplicaA: string, regla: unknown, vigenteDesde: string, vigenteHasta: string, todosEstablecimientos: boolean, establecimientoIds: Array<string>, estado: EstadoPromocion, version: number, beneficio: { tipo: TipoBeneficio, valor: string } }>, establecimientos: Array<{ id: string, nombre: string, activo: boolean }> };

export type Promociones_SimularQueryVariables = Exact<{
  datos: SimulacionDatos;
}>;


export type Promociones_SimularQuery = { simular: { incluyeImpuesto: boolean, precioLista: string, cantidad: string, descuento: string, subtotal: string, isc: string, tasaIgv: string, igv: string, icbper: string, total: string, promocion: { id: string, nombre: string, tipo: TipoPromocion, regla: unknown } | null } | null };


export const Promociones_ListadoDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"Promociones_Listado"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"estado"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"EstadoPromocion"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"promociones"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"estado"},"value":{"kind":"Variable","name":{"kind":"Name","value":"estado"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"nombre"}},{"kind":"Field","name":{"kind":"Name","value":"tipo"}},{"kind":"Field","name":{"kind":"Name","value":"aplicaA"}},{"kind":"Field","name":{"kind":"Name","value":"regla"}},{"kind":"Field","name":{"kind":"Name","value":"beneficio"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"tipo"}},{"kind":"Field","name":{"kind":"Name","value":"valor"}}]}},{"kind":"Field","name":{"kind":"Name","value":"vigenteDesde"}},{"kind":"Field","name":{"kind":"Name","value":"vigenteHasta"}},{"kind":"Field","name":{"kind":"Name","value":"todosEstablecimientos"}},{"kind":"Field","name":{"kind":"Name","value":"establecimientoIds"}},{"kind":"Field","name":{"kind":"Name","value":"estado"}},{"kind":"Field","name":{"kind":"Name","value":"version"}}]}},{"kind":"Field","name":{"kind":"Name","value":"establecimientos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"nombre"}},{"kind":"Field","name":{"kind":"Name","value":"activo"}}]}}]}}]} as unknown as DocumentNode<Promociones_ListadoQuery, Promociones_ListadoQueryVariables>;
export const Promociones_SimularDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"Promociones_Simular"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"datos"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"SimulacionDatos"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"simular"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"datos"},"value":{"kind":"Variable","name":{"kind":"Name","value":"datos"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"incluyeImpuesto"}},{"kind":"Field","name":{"kind":"Name","value":"precioLista"}},{"kind":"Field","name":{"kind":"Name","value":"cantidad"}},{"kind":"Field","name":{"kind":"Name","value":"promocion"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"nombre"}},{"kind":"Field","name":{"kind":"Name","value":"tipo"}},{"kind":"Field","name":{"kind":"Name","value":"regla"}}]}},{"kind":"Field","name":{"kind":"Name","value":"descuento"}},{"kind":"Field","name":{"kind":"Name","value":"subtotal"}},{"kind":"Field","name":{"kind":"Name","value":"isc"}},{"kind":"Field","name":{"kind":"Name","value":"tasaIgv"}},{"kind":"Field","name":{"kind":"Name","value":"igv"}},{"kind":"Field","name":{"kind":"Name","value":"icbper"}},{"kind":"Field","name":{"kind":"Name","value":"total"}}]}}]}}]} as unknown as DocumentNode<Promociones_SimularQuery, Promociones_SimularQueryVariables>;