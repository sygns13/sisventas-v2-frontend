import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';
/** Internal type. DO NOT USE DIRECTLY. */
type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
/** Internal type. DO NOT USE DIRECTLY. */
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
export type EstadoInventario =
  | 'ACTIVO'
  | 'APAGADO'
  /** Falta cerrar el conteo inicial: Ventas aún no reserva. */
  | 'INICIALIZANDO';

export type EstadoStock =
  /** Disponible 0. */
  | 'AGOTADO'
  /** Disponible menor o igual al mínimo. */
  | 'BAJO'
  | 'OK';

export type TipoDocumentoMovimiento =
  | 'AJUSTE'
  | 'COMPRA'
  | 'INGRESO_LIBRE'
  | 'INICIAL'
  | 'RETIRO'
  | 'REVERSION'
  | 'TRANSFERENCIA'
  | 'VENTA';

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

export type Inventario_ContextoQueryVariables = Exact<{ [key: string]: never; }>;


export type Inventario_ContextoQuery = { estadoInventario: EstadoInventario, establecimientos: Array<{ id: string, nombre: string, activo: boolean }> };

export type Inventario_ListadoQueryVariables = Exact<{
  establecimientoId: string;
  estado?: EstadoStock | null | undefined;
  categoriaId?: string | null | undefined;
  marcaId?: string | null | undefined;
  buscar?: string | null | undefined;
  pagina?: number | null | undefined;
  tamano?: number | null | undefined;
}>;


export type Inventario_ListadoQuery = { inventario: { total: number, items: Array<{ disponibleBase: string, reservadoBase: string, minimo: string | null, estado: EstadoStock, producto: { id: string, codigo: string, nombre: string } }> }, conteosPorEstado: { todos: number, bajo: number, agotado: number }, categorias: { items: Array<{ id: string, nombre: string }> }, marcas: { items: Array<{ id: string, nombre: string }> } };

export type Inventario_HoyQueryVariables = Exact<{
  establecimientoId: string;
  tamano?: number | null | undefined;
}>;


export type Inventario_HoyQuery = { movimientosHoy: { total: number, items: Array<{ id: string, tipo: TipoDocumentoMovimiento, motivoCodigo: string | null, creadoEn: string, establecimiento: { id: string, nombre: string }, establecimientoDestino: { id: string, nombre: string } | null, referencia: { numero: string | null } | null, movimientos: Array<{ id: string, tipo: TipoMovimiento, cantidadBase: string, establecimiento: { id: string }, producto: { id: string, nombre: string } }> }> } };

export type Inventario_StockSubscriptionVariables = Exact<{
  establecimientoId: string;
}>;


export type Inventario_StockSubscription = { stockActualizado: { establecimientoId: string } };


export const Inventario_ContextoDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"Inventario_Contexto"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"estadoInventario"}},{"kind":"Field","name":{"kind":"Name","value":"establecimientos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"nombre"}},{"kind":"Field","name":{"kind":"Name","value":"activo"}}]}}]}}]} as unknown as DocumentNode<Inventario_ContextoQuery, Inventario_ContextoQueryVariables>;
export const Inventario_ListadoDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"Inventario_Listado"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"establecimientoId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"estado"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"EstadoStock"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"categoriaId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"ID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"marcaId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"ID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"buscar"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"pagina"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}},"defaultValue":{"kind":"IntValue","value":"0"}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"tamano"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}},"defaultValue":{"kind":"IntValue","value":"20"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"inventario"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"establecimientoId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"establecimientoId"}}},{"kind":"Argument","name":{"kind":"Name","value":"estado"},"value":{"kind":"Variable","name":{"kind":"Name","value":"estado"}}},{"kind":"Argument","name":{"kind":"Name","value":"categoriaId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"categoriaId"}}},{"kind":"Argument","name":{"kind":"Name","value":"marcaId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"marcaId"}}},{"kind":"Argument","name":{"kind":"Name","value":"buscar"},"value":{"kind":"Variable","name":{"kind":"Name","value":"buscar"}}},{"kind":"Argument","name":{"kind":"Name","value":"pagina"},"value":{"kind":"Variable","name":{"kind":"Name","value":"pagina"}}},{"kind":"Argument","name":{"kind":"Name","value":"tamano"},"value":{"kind":"Variable","name":{"kind":"Name","value":"tamano"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"total"}},{"kind":"Field","name":{"kind":"Name","value":"items"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"producto"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"codigo"}},{"kind":"Field","name":{"kind":"Name","value":"nombre"}}]}},{"kind":"Field","name":{"kind":"Name","value":"disponibleBase"}},{"kind":"Field","name":{"kind":"Name","value":"reservadoBase"}},{"kind":"Field","name":{"kind":"Name","value":"minimo"}},{"kind":"Field","name":{"kind":"Name","value":"estado"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"conteosPorEstado"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"establecimientoId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"establecimientoId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"todos"}},{"kind":"Field","name":{"kind":"Name","value":"bajo"}},{"kind":"Field","name":{"kind":"Name","value":"agotado"}}]}},{"kind":"Field","name":{"kind":"Name","value":"categorias"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"activo"},"value":{"kind":"BooleanValue","value":true}},{"kind":"Argument","name":{"kind":"Name","value":"tamano"},"value":{"kind":"IntValue","value":"100"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"items"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"nombre"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"marcas"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"activo"},"value":{"kind":"BooleanValue","value":true}},{"kind":"Argument","name":{"kind":"Name","value":"tamano"},"value":{"kind":"IntValue","value":"100"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"items"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"nombre"}}]}}]}}]}}]} as unknown as DocumentNode<Inventario_ListadoQuery, Inventario_ListadoQueryVariables>;
export const Inventario_HoyDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"Inventario_Hoy"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"establecimientoId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"tamano"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}},"defaultValue":{"kind":"IntValue","value":"10"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"movimientosHoy"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"establecimientoId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"establecimientoId"}}},{"kind":"Argument","name":{"kind":"Name","value":"tamano"},"value":{"kind":"Variable","name":{"kind":"Name","value":"tamano"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"total"}},{"kind":"Field","name":{"kind":"Name","value":"items"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"tipo"}},{"kind":"Field","name":{"kind":"Name","value":"motivoCodigo"}},{"kind":"Field","name":{"kind":"Name","value":"establecimiento"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"nombre"}}]}},{"kind":"Field","name":{"kind":"Name","value":"establecimientoDestino"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"nombre"}}]}},{"kind":"Field","name":{"kind":"Name","value":"referencia"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"numero"}}]}},{"kind":"Field","name":{"kind":"Name","value":"creadoEn"}},{"kind":"Field","name":{"kind":"Name","value":"movimientos"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"tipo"}},{"kind":"Field","name":{"kind":"Name","value":"cantidadBase"}},{"kind":"Field","name":{"kind":"Name","value":"establecimiento"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}}]}},{"kind":"Field","name":{"kind":"Name","value":"producto"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"nombre"}}]}}]}}]}}]}}]}}]} as unknown as DocumentNode<Inventario_HoyQuery, Inventario_HoyQueryVariables>;
export const Inventario_StockDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"Inventario_Stock"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"establecimientoId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"stockActualizado"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"establecimientoId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"establecimientoId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"establecimientoId"}}]}}]}}]} as unknown as DocumentNode<Inventario_StockSubscription, Inventario_StockSubscriptionVariables>;