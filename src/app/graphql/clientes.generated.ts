import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';
/** Internal type. DO NOT USE DIRECTLY. */
type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
/** Internal type. DO NOT USE DIRECTLY. */
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
export type CondicionSunat =
  /** Aún no se consultó. */
  | 'DESCONOCIDO'
  | 'HABIDO'
  /** El documento no es un RUC. */
  | 'NO_APLICA'
  | 'NO_HABIDO';

export type MotivoBloqueoCredito =
  | 'BLOQUEO_MANUAL'
  | 'NO_HABIDO'
  /** Línea 0: solo contado. */
  | 'SIN_LINEA';

export type Clientes_ListadoQueryVariables = Exact<{
  buscar?: string | null | undefined;
  activo?: boolean | null | undefined;
  pagina?: number | null | undefined;
  tamano?: number | null | undefined;
}>;


export type Clientes_ListadoQuery = { clientes: { total: number, pagina: number, tamano: number, items: Array<{ id: string, numeroDocumento: string, nombre: string, condicionSunat: CondicionSunat, esClientesVarios: boolean, activo: boolean, tipoDocumento: { codigo: string, abreviatura: string }, credito: { linea: string, usado: string, bloqueado: boolean, motivoBloqueo: MotivoBloqueoCredito | null } }> } };

export type Clientes_DetalleQueryVariables = Exact<{
  id: string;
}>;


export type Clientes_DetalleQuery = { cliente: { id: string, numeroDocumento: string, nombre: string, nombreComercial: string | null, direccion: string | null, ubigeo: string | null, correos: Array<string>, telefono: string | null, esClientesVarios: boolean, condicionSunat: CondicionSunat, estadoContribuyente: string | null, condicionConsultadaEn: string | null, activo: boolean, version: number, tipoDocumento: { codigo: string, abreviatura: string }, credito: { linea: string, usado: string, disponible: string, bloqueado: boolean, bloqueoManual: boolean, motivoBloqueo: MotivoBloqueoCredito | null } } | null };

export type Clientes_TiposDocumentoQueryVariables = Exact<{ [key: string]: never; }>;


export type Clientes_TiposDocumentoQuery = { tiposDocumentoIdentidad: Array<{ codigo: string, abreviatura: string, descripcion: string, longitudMin: number | null, longitudMax: number | null, soloDigitos: boolean }> };


export const Clientes_ListadoDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"Clientes_Listado"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"buscar"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"activo"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}},"defaultValue":{"kind":"BooleanValue","value":true}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"pagina"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}},"defaultValue":{"kind":"IntValue","value":"0"}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"tamano"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}},"defaultValue":{"kind":"IntValue","value":"20"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"clientes"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"buscar"},"value":{"kind":"Variable","name":{"kind":"Name","value":"buscar"}}},{"kind":"Argument","name":{"kind":"Name","value":"activo"},"value":{"kind":"Variable","name":{"kind":"Name","value":"activo"}}},{"kind":"Argument","name":{"kind":"Name","value":"pagina"},"value":{"kind":"Variable","name":{"kind":"Name","value":"pagina"}}},{"kind":"Argument","name":{"kind":"Name","value":"tamano"},"value":{"kind":"Variable","name":{"kind":"Name","value":"tamano"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"total"}},{"kind":"Field","name":{"kind":"Name","value":"pagina"}},{"kind":"Field","name":{"kind":"Name","value":"tamano"}},{"kind":"Field","name":{"kind":"Name","value":"items"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"tipoDocumento"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"codigo"}},{"kind":"Field","name":{"kind":"Name","value":"abreviatura"}}]}},{"kind":"Field","name":{"kind":"Name","value":"numeroDocumento"}},{"kind":"Field","name":{"kind":"Name","value":"nombre"}},{"kind":"Field","name":{"kind":"Name","value":"condicionSunat"}},{"kind":"Field","name":{"kind":"Name","value":"esClientesVarios"}},{"kind":"Field","name":{"kind":"Name","value":"activo"}},{"kind":"Field","name":{"kind":"Name","value":"credito"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"linea"}},{"kind":"Field","name":{"kind":"Name","value":"usado"}},{"kind":"Field","name":{"kind":"Name","value":"bloqueado"}},{"kind":"Field","name":{"kind":"Name","value":"motivoBloqueo"}}]}}]}}]}}]}}]} as unknown as DocumentNode<Clientes_ListadoQuery, Clientes_ListadoQueryVariables>;
export const Clientes_DetalleDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"Clientes_Detalle"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"id"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"cliente"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"id"},"value":{"kind":"Variable","name":{"kind":"Name","value":"id"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"tipoDocumento"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"codigo"}},{"kind":"Field","name":{"kind":"Name","value":"abreviatura"}}]}},{"kind":"Field","name":{"kind":"Name","value":"numeroDocumento"}},{"kind":"Field","name":{"kind":"Name","value":"nombre"}},{"kind":"Field","name":{"kind":"Name","value":"nombreComercial"}},{"kind":"Field","name":{"kind":"Name","value":"direccion"}},{"kind":"Field","name":{"kind":"Name","value":"ubigeo"}},{"kind":"Field","name":{"kind":"Name","value":"correos"}},{"kind":"Field","name":{"kind":"Name","value":"telefono"}},{"kind":"Field","name":{"kind":"Name","value":"esClientesVarios"}},{"kind":"Field","name":{"kind":"Name","value":"condicionSunat"}},{"kind":"Field","name":{"kind":"Name","value":"estadoContribuyente"}},{"kind":"Field","name":{"kind":"Name","value":"condicionConsultadaEn"}},{"kind":"Field","name":{"kind":"Name","value":"credito"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"linea"}},{"kind":"Field","name":{"kind":"Name","value":"usado"}},{"kind":"Field","name":{"kind":"Name","value":"disponible"}},{"kind":"Field","name":{"kind":"Name","value":"bloqueado"}},{"kind":"Field","name":{"kind":"Name","value":"bloqueoManual"}},{"kind":"Field","name":{"kind":"Name","value":"motivoBloqueo"}}]}},{"kind":"Field","name":{"kind":"Name","value":"activo"}},{"kind":"Field","name":{"kind":"Name","value":"version"}}]}}]}}]} as unknown as DocumentNode<Clientes_DetalleQuery, Clientes_DetalleQueryVariables>;
export const Clientes_TiposDocumentoDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"Clientes_TiposDocumento"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"tiposDocumentoIdentidad"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"codigo"}},{"kind":"Field","name":{"kind":"Name","value":"abreviatura"}},{"kind":"Field","name":{"kind":"Name","value":"descripcion"}},{"kind":"Field","name":{"kind":"Name","value":"longitudMin"}},{"kind":"Field","name":{"kind":"Name","value":"longitudMax"}},{"kind":"Field","name":{"kind":"Name","value":"soloDigitos"}}]}}]}}]} as unknown as DocumentNode<Clientes_TiposDocumentoQuery, Clientes_TiposDocumentoQueryVariables>;