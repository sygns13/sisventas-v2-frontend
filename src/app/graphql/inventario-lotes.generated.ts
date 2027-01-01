import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';
/** Internal type. DO NOT USE DIRECTLY. */
type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
/** Internal type. DO NOT USE DIRECTLY. */
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
export type SituacionLote =
  /** Vence en los próximos días (30 por defecto). */
  | 'POR_VENCER'
  | 'VENCIDO'
  /** También sin fecha de vencimiento. */
  | 'VIGENTE';

export type Inventario_LotesQueryVariables = Exact<{
  establecimientoId: string;
  productoId?: string | null | undefined;
  situacion?: SituacionLote | null | undefined;
  activo?: boolean | null | undefined;
  conStock?: boolean | null | undefined;
  pagina?: number | null | undefined;
  tamano?: number | null | undefined;
}>;


export type Inventario_LotesQuery = { lotes: { total: number, items: Array<{ id: string, codigo: string, fechaIngreso: string, fechaVencimiento: string | null, situacion: SituacionLote, fisicoBase: string, reservadoBase: string, orden: number, activo: boolean, version: number, producto: { id: string, codigo: string, nombre: string } }> } };


export const Inventario_LotesDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"Inventario_Lotes"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"establecimientoId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"productoId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"ID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"situacion"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"SituacionLote"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"activo"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"conStock"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}},"defaultValue":{"kind":"BooleanValue","value":false}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"pagina"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}},"defaultValue":{"kind":"IntValue","value":"0"}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"tamano"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}},"defaultValue":{"kind":"IntValue","value":"20"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"lotes"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"establecimientoId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"establecimientoId"}}},{"kind":"Argument","name":{"kind":"Name","value":"productoId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"productoId"}}},{"kind":"Argument","name":{"kind":"Name","value":"situacion"},"value":{"kind":"Variable","name":{"kind":"Name","value":"situacion"}}},{"kind":"Argument","name":{"kind":"Name","value":"activo"},"value":{"kind":"Variable","name":{"kind":"Name","value":"activo"}}},{"kind":"Argument","name":{"kind":"Name","value":"conStock"},"value":{"kind":"Variable","name":{"kind":"Name","value":"conStock"}}},{"kind":"Argument","name":{"kind":"Name","value":"pagina"},"value":{"kind":"Variable","name":{"kind":"Name","value":"pagina"}}},{"kind":"Argument","name":{"kind":"Name","value":"tamano"},"value":{"kind":"Variable","name":{"kind":"Name","value":"tamano"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"total"}},{"kind":"Field","name":{"kind":"Name","value":"items"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"codigo"}},{"kind":"Field","name":{"kind":"Name","value":"producto"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"codigo"}},{"kind":"Field","name":{"kind":"Name","value":"nombre"}}]}},{"kind":"Field","name":{"kind":"Name","value":"fechaIngreso"}},{"kind":"Field","name":{"kind":"Name","value":"fechaVencimiento"}},{"kind":"Field","name":{"kind":"Name","value":"situacion"}},{"kind":"Field","name":{"kind":"Name","value":"fisicoBase"}},{"kind":"Field","name":{"kind":"Name","value":"reservadoBase"}},{"kind":"Field","name":{"kind":"Name","value":"orden"}},{"kind":"Field","name":{"kind":"Name","value":"activo"}},{"kind":"Field","name":{"kind":"Name","value":"version"}}]}}]}}]}}]} as unknown as DocumentNode<Inventario_LotesQuery, Inventario_LotesQueryVariables>;