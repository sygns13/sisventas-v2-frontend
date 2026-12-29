import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { DOCUMENT, inject } from '@angular/core';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { Sesion } from '../sesion/sesion';

function esPropia(url: string, origen: string): boolean {
  const destino = new URL(url, origen);
  return (
    destino.origin === origen &&
    (destino.pathname.startsWith('/api/') || destino.pathname === '/graphql')
  );
}

/** El token va solo a /api y /graphql de este origen (corrige D14). Un 401 renueva y reintenta una vez. */
export const autorizacion: HttpInterceptorFn = (peticion, siguiente) => {
  if (!esPropia(peticion.url, inject(DOCUMENT).location.origin)) return siguiente(peticion);
  const sesion = inject(Sesion);
  const sinToken = () =>
    new HttpErrorResponse({ status: 0, statusText: 'Sin sesión', url: peticion.url });
  const enviar = (token: string | null) =>
    token ? siguiente(conToken(peticion, token)) : throwError(sinToken);

  return from(sesion.tokenVigente()).pipe(
    switchMap((token) =>
      enviar(token).pipe(
        catchError((error: unknown) =>
          token && error instanceof HttpErrorResponse && error.status === 401
            ? from(sesion.renovar()).pipe(
                switchMap(() => from(sesion.tokenVigente())),
                switchMap(enviar),
              )
            : throwError(() => error),
        ),
      ),
    ),
  );
};

function conToken(peticion: HttpRequest<unknown>, token: string): HttpRequest<unknown> {
  return peticion.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
}
