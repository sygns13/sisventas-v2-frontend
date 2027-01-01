import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';
/** Internal type. DO NOT USE DIRECTLY. */
type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
/** Internal type. DO NOT USE DIRECTLY. */
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
export type MotivoAvisoConteo =
  /** Una venta, una compra o su anulación lo movió después de contarlo. */
  | 'MOVIDO_TRAS_CONTEO'
  /** Tiene stock de antes de apagar el módulo y nadie lo contó. */
  | 'SIN_CONTAR';

export type Inventario_ConteoQueryVariables = Exact<{ [key: string]: never; }>;


export type Inventario_ConteoQuery = { conteoInicial: { establecimientos: Array<{ cerrado: boolean, cerradoEn: string | null, contados: number, porContar: number, totalAvisos: number, establecimiento: { id: string, nombre: string }, avisos: Array<{ motivo: MotivoAvisoConteo, producto: { id: string, codigo: string, nombre: string } }> }> } | null };


export const Inventario_ConteoDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"Inventario_Conteo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"conteoInicial"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"establecimientos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"establecimiento"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"nombre"}}]}},{"kind":"Field","name":{"kind":"Name","value":"cerrado"}},{"kind":"Field","name":{"kind":"Name","value":"cerradoEn"}},{"kind":"Field","name":{"kind":"Name","value":"contados"}},{"kind":"Field","name":{"kind":"Name","value":"porContar"}},{"kind":"Field","name":{"kind":"Name","value":"totalAvisos"}},{"kind":"Field","name":{"kind":"Name","value":"avisos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"motivo"}},{"kind":"Field","name":{"kind":"Name","value":"producto"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"codigo"}},{"kind":"Field","name":{"kind":"Name","value":"nombre"}}]}}]}}]}}]}}]}}]} as unknown as DocumentNode<Inventario_ConteoQuery, Inventario_ConteoQueryVariables>;