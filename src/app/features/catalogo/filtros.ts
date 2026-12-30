export type Estado = 'activos' | 'inactivos' | 'todos';

/** Valor de `activo` en las consultas de Catálogo. */
export const ACTIVO: Record<Estado, boolean | null> = {
  activos: true,
  inactivos: false,
  todos: null,
};
