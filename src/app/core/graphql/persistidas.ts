import { inject, isDevMode } from '@angular/core';
import { ApolloLink } from '@apollo/client';
import { print } from '@apollo/client/utilities';
import type { GraphQLFormattedError } from 'graphql';
import { from, switchMap, tap } from 'rxjs';
import { Navegador } from '../navegador';

async function sha256(texto: string): Promise<string> {
  const huella = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return Array.from(new Uint8Array(huella), (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Envía el hash en lugar del documento (H-GQL-03). En `ng serve`, el documento: el router local lo acepta y así una
 * operación nueva se prueba antes de fijarla. Sin el respaldo de Apollo (reenviar el documento): en producción es 403.
 */
export function enlacePersistidas(porHash = !isDevMode()): ApolloLink {
  const navegador = inject(Navegador);
  const revisar = (errores: unknown) => {
    if (!Array.isArray(errores)) return;
    const codigos = (errores as readonly GraphQLFormattedError[]).map(
      (e) => e.extensions?.['code'],
    );
    if (codigos.includes('PERSISTED_QUERY_NOT_FOUND')) navegador.recargarPorVersion();
  };
  return new ApolloLink((operacion, siguiente) => {
    if (!porHash) return siguiente(operacion);
    return from(sha256(print(operacion.query))).pipe(
      switchMap((sha256Hash) => {
        operacion.extensions['persistedQuery'] = { version: 1, sha256Hash };
        operacion.setContext({ includeQuery: false, includeExtensions: true });
        return siguiente(operacion);
      }),
      // Por HTTP llega en la respuesta; en una suscripción, graphql-ws lo entrega como error
      tap({
        next: ({ errors }) => {
          revisar(errors);
        },
        error: revisar,
      }),
    );
  });
}
