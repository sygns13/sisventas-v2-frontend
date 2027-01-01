import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';
/** Internal type. DO NOT USE DIRECTLY. */
type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
/** Internal type. DO NOT USE DIRECTLY. */
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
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

export type Inventario_KardexQueryVariables = Exact<{
  establecimientoId: string;
  productoId?: string | null | undefined;
  tipo?: Array<TipoMovimiento> | TipoMovimiento | null | undefined;
  desde?: string | null | undefined;
  hasta?: string | null | undefined;
  pagina?: number | null | undefined;
  tamano?: number | null | undefined;
}>;


export type Inventario_KardexQuery = { movimientos: { total: number, items: Array<{ id: string, tipo: TipoMovimiento, registradoEn: string, cantidadBase: string, saldoBase: string, costoUnitario: string | null, producto: { id: string, codigo: string, nombre: string }, lote: { id: string, codigo: string } | null, documento: { id: string, motivoCodigo: string | null, motivo: string | null, referencia: { numero: string | null } | null } }> } };


export const Inventario_KardexDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"Inventario_Kardex"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"establecimientoId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"productoId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"ID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"tipo"}},"type":{"kind":"ListType","type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"TipoMovimiento"}}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"desde"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Date"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"hasta"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Date"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"pagina"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}},"defaultValue":{"kind":"IntValue","value":"0"}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"tamano"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}},"defaultValue":{"kind":"IntValue","value":"20"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"movimientos"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"establecimientoId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"establecimientoId"}}},{"kind":"Argument","name":{"kind":"Name","value":"productoId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"productoId"}}},{"kind":"Argument","name":{"kind":"Name","value":"tipo"},"value":{"kind":"Variable","name":{"kind":"Name","value":"tipo"}}},{"kind":"Argument","name":{"kind":"Name","value":"desde"},"value":{"kind":"Variable","name":{"kind":"Name","value":"desde"}}},{"kind":"Argument","name":{"kind":"Name","value":"hasta"},"value":{"kind":"Variable","name":{"kind":"Name","value":"hasta"}}},{"kind":"Argument","name":{"kind":"Name","value":"pagina"},"value":{"kind":"Variable","name":{"kind":"Name","value":"pagina"}}},{"kind":"Argument","name":{"kind":"Name","value":"tamano"},"value":{"kind":"Variable","name":{"kind":"Name","value":"tamano"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"total"}},{"kind":"Field","name":{"kind":"Name","value":"items"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"tipo"}},{"kind":"Field","name":{"kind":"Name","value":"registradoEn"}},{"kind":"Field","name":{"kind":"Name","value":"producto"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"codigo"}},{"kind":"Field","name":{"kind":"Name","value":"nombre"}}]}},{"kind":"Field","name":{"kind":"Name","value":"lote"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"codigo"}}]}},{"kind":"Field","name":{"kind":"Name","value":"cantidadBase"}},{"kind":"Field","name":{"kind":"Name","value":"saldoBase"}},{"kind":"Field","name":{"kind":"Name","value":"costoUnitario"}},{"kind":"Field","name":{"kind":"Name","value":"documento"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"motivoCodigo"}},{"kind":"Field","name":{"kind":"Name","value":"motivo"}},{"kind":"Field","name":{"kind":"Name","value":"referencia"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"numero"}}]}}]}}]}}]}}]}}]} as unknown as DocumentNode<Inventario_KardexQuery, Inventario_KardexQueryVariables>;