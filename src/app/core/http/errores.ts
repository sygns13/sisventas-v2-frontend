import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { AbstractControl } from '@angular/forms';
import { catchError, throwError } from 'rxjs';
import { aplicarProblema, Problema } from '../../ui/problema';

/** Rechazo de un comando REST, siempre con un problema que se puede mostrar (RFC 9457). */
export class ErrorApi extends Error {
  constructor(readonly problema: Problema) {
    super(problema.title);
    this.name = 'ErrorApi';
  }
}

const SIN_CONEXION: Problema = {
  title: 'No hay conexión con el servidor',
  detail: 'Revisa tu conexión y vuelve a intentar.',
};
const GENERICO: Problema = {
  title: 'No se pudo completar la operación',
  detail: 'Vuelve a intentar en unos segundos.',
};
const VERSION: Problema = {
  title: 'Otro usuario modificó este registro',
  detail: 'Cargamos la versión actual: revisa los datos y vuelve a guardar.',
};

function leerProblema({ status, error }: HttpErrorResponse): Problema {
  if (status === 0) return SIN_CONEXION;
  // Un 5xx o la respuesta de un proxy no se muestran tal cual
  const cuerpo: unknown = error;
  if (status < 500 && typeof cuerpo === 'object' && cuerpo !== null && 'title' in cuerpo) {
    return { ...(cuerpo as Problema), status };
  }
  return { ...GENERICO, status };
}

/** /api: cada error llega a la pantalla como ErrorApi. */
export const problemas: HttpInterceptorFn = (peticion, siguiente) =>
  peticion.url.startsWith('/api/')
    ? siguiente(peticion).pipe(
        catchError((error: unknown) =>
          throwError(() =>
            error instanceof HttpErrorResponse ? new ErrorApi(leerProblema(error)) : error,
          ),
        ),
      )
    : siguiente(peticion);

export interface Rechazo {
  readonly problema: Problema;
  /** Errores de un 422 que no tienen control en el formulario. */
  readonly sueltos: readonly string[];
}

/**
 * Lo que muestra `sv-resumen-problema` tras un comando rechazado (H-FE-04): 412 (cambió la versión) recarga el
 * recurso, 422 reparte los errores en el formulario y lo demás se muestra con el texto del servicio.
 */
export function atenderRechazo(
  error: unknown,
  opciones: { readonly formulario?: AbstractControl; readonly recargar?: () => void } = {},
): Rechazo {
  const problema = error instanceof ErrorApi ? error.problema : GENERICO;
  if (problema.status === 412) {
    opciones.recargar?.();
    return { problema: { ...VERSION, status: 412 }, sueltos: [] };
  }
  const sueltos =
    problema.status === 422 && opciones.formulario
      ? aplicarProblema(opciones.formulario, problema)
      : Object.values(problema.errors ?? {}).flat();
  return { problema, sueltos };
}
