import { AbstractControl } from '@angular/forms';

/** Problem Details (RFC 9457), común a todas las API (contratos/openapi). */
export interface Problema {
  readonly title?: string;
  readonly status?: number;
  readonly detail?: string;
  readonly errors?: Readonly<Record<string, readonly string[]>>;
  /** Clientes: el que ya tiene ese documento (R372). */
  readonly clienteId?: string;
  /** Inventario: productos por revisar antes de cerrar el conteo inicial (R641). */
  readonly totalAvisos?: number;
}

/**
 * Lleva cada error de un 422 a su control ("unidades[0].factor" → unidades.0.factor) y devuelve los que no tienen
 * uno, para el resumen. El error se borra cuando el usuario cambia ese campo.
 */
export function aplicarProblema(formulario: AbstractControl, problema: Problema): string[] {
  const sueltos: string[] = [];
  for (const [campo, mensajes] of Object.entries(problema.errors ?? {})) {
    const control = formulario.get(campo.replace(/\[(\d+)\]/g, '.$1'));
    if (control) {
      control.setErrors({ ...control.errors, servidor: [...mensajes] });
      control.markAsTouched();
    } else {
      sueltos.push(...mensajes);
    }
  }
  return sueltos;
}
