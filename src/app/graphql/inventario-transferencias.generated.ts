import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';
/** Internal type. DO NOT USE DIRECTLY. */
type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
/** Internal type. DO NOT USE DIRECTLY. */
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
export type EstadoGuia =
  | 'ACEPTADA'
  | 'PENDIENTE'
  | 'RECHAZADA';

export type TipoMovimiento =
  | 'AJUSTE'
  /** Venta confirmada sin stock suficiente (H-INV-01). */
  | 'FALTANTE_VENTA'
  | 'INGRESO_COMPRA'
  | 'INGRESO_LIBRE'
  | 'INICIAL'
  | 'RETIRO'
  | 'REVERSION_COMPRA'
  | 'REVERSION_VENTA'
  | 'SALIDA_VENTA'
  | 'TRANSFERENCIA_INGRESO'
  | 'TRANSFERENCIA_SALIDA';

export type Inventario_TransferenciasQueryVariables = Exact<{
  establecimientoId: string;
  desde?: string | null | undefined;
  hasta?: string | null | undefined;
  estadoGuia?: EstadoGuia | null | undefined;
  pagina?: number | null | undefined;
  tamano?: number | null | undefined;
}>;


export type Inventario_TransferenciasQuery = { transferencias: { total: number, items: Array<{ id: string, creadoEn: string, motivo: string | null, origen: { id: string, nombre: string }, destino: { id: string, nombre: string }, guia: { estado: EstadoGuia, serie: string | null, numero: string | null } | null, movimientos: Array<{ id: string, tipo: TipoMovimiento, cantidadBase: string, producto: { id: string, nombre: string } }> }> } };


export const Inventario_TransferenciasDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"Inventario_Transferencias"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"establecimientoId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"desde"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Date"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"hasta"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Date"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"estadoGuia"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"EstadoGuia"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"pagina"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}},"defaultValue":{"kind":"IntValue","value":"0"}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"tamano"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}},"defaultValue":{"kind":"IntValue","value":"20"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"transferencias"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"establecimientoId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"establecimientoId"}}},{"kind":"Argument","name":{"kind":"Name","value":"desde"},"value":{"kind":"Variable","name":{"kind":"Name","value":"desde"}}},{"kind":"Argument","name":{"kind":"Name","value":"hasta"},"value":{"kind":"Variable","name":{"kind":"Name","value":"hasta"}}},{"kind":"Argument","name":{"kind":"Name","value":"estadoGuia"},"value":{"kind":"Variable","name":{"kind":"Name","value":"estadoGuia"}}},{"kind":"Argument","name":{"kind":"Name","value":"pagina"},"value":{"kind":"Variable","name":{"kind":"Name","value":"pagina"}}},{"kind":"Argument","name":{"kind":"Name","value":"tamano"},"value":{"kind":"Variable","name":{"kind":"Name","value":"tamano"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"total"}},{"kind":"Field","name":{"kind":"Name","value":"items"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"creadoEn"}},{"kind":"Field","name":{"kind":"Name","value":"origen"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"nombre"}}]}},{"kind":"Field","name":{"kind":"Name","value":"destino"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"nombre"}}]}},{"kind":"Field","name":{"kind":"Name","value":"motivo"}},{"kind":"Field","name":{"kind":"Name","value":"guia"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"estado"}},{"kind":"Field","name":{"kind":"Name","value":"serie"}},{"kind":"Field","name":{"kind":"Name","value":"numero"}}]}},{"kind":"Field","name":{"kind":"Name","value":"movimientos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"tipo"}},{"kind":"Field","name":{"kind":"Name","value":"cantidadBase"}},{"kind":"Field","name":{"kind":"Name","value":"producto"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"nombre"}}]}}]}}]}}]}}]}}]} as unknown as DocumentNode<Inventario_TransferenciasQuery, Inventario_TransferenciasQueryVariables>;