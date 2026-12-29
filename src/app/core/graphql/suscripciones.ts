import { DOCUMENT, inject, Injectable, InjectionToken } from '@angular/core';
import { ApolloLink } from '@apollo/client';
import { print } from '@apollo/client/utilities';
import type { Client, ExecutionResult } from 'graphql-ws/client';
import { Observable, Subject } from 'rxjs';
import { Sesion } from '../sesion/sesion';

const ESPERA_MAXIMA_MS = 30_000;
const ESPERA_TOKEN_MS = 5_000;

/** Solo para las pruebas: otra implementación de WebSocket. */
export const WEBSOCKET = new InjectionToken<unknown>('WEBSOCKET', {
  providedIn: 'root',
  factory: () => undefined,
});

/**
 * Suscripciones por /graphql/ws (H-FE-04). `graphql-ws` se descarga con la primera. El router cierra con 4403 cuando
 * vence el token (R548): el cliente reconecta con el vigente y vuelve a suscribirse solo. Si el usuario no está, espera
 * a que vuelva, sin conexión: una pantalla abierta no mantiene viva la sesión.
 */
@Injectable({ providedIn: 'root' })
export class Suscripciones {
  private readonly sesion = inject(Sesion);
  private readonly origen = inject(DOCUMENT).location.origin;
  private readonly webSocketImpl = inject(WEBSOCKET);
  private readonly reconexion = new Subject<void>();
  /** Tras un corte pudo perderse un aviso: la pantalla vuelve a consultar su estado. */
  readonly reconectado = this.reconexion.asObservable();
  private cliente: Promise<Client> | null = null;

  readonly enlace = new ApolloLink(
    (operacion) =>
      new Observable((salida) => {
        let cancelar: (() => void) | undefined;
        let activa = true;
        this.conectar().then(
          (cliente) => {
            if (!activa) return;
            const { operationName, variables, extensions, query } = operacion;
            const persistida = 'persistedQuery' in extensions;
            cancelar = cliente.subscribe(
              { operationName, variables, extensions, query: persistida ? '' : print(query) },
              {
                next: (resultado) => {
                  salida.next(resultado as ExecutionResult);
                },
                error: (error) => {
                  salida.error(error);
                },
                complete: () => {
                  salida.complete();
                },
              },
            );
          },
          (error: unknown) => {
            this.cliente = null; // no se pudo descargar graphql-ws: la próxima vuelve a intentar
            salida.error(error);
          },
        );
        return () => {
          activa = false;
          cancelar?.();
        };
      }),
  );

  private conectar(): Promise<Client> {
    this.cliente ??= import('graphql-ws/client').then(({ createClient }) =>
      createClient({
        url: `${this.origen.replace(/^http/, 'ws')}/graphql/ws`,
        webSocketImpl: this.webSocketImpl,
        connectionParams: async () => {
          let token = await this.sesion.tokenVigente();
          // Keycloak no responde: un error aquí terminaría la suscripción en vez de reintentar
          while (!token) {
            await new Promise((listo) => setTimeout(listo, ESPERA_TOKEN_MS));
            token = await this.sesion.tokenVigente();
          }
          return { Authorization: `Bearer ${token}` };
        },
        keepAlive: 20_000,
        retryAttempts: Infinity,
        shouldRetry: () => true,
        retryWait: async (intentos) => {
          await new Promise((listo) =>
            setTimeout(listo, Math.min(1000 * 2 ** intentos, ESPERA_MAXIMA_MS) * Math.random()),
          );
          await this.sesion.esperarActividad();
        },
        on: {
          connected: (_socket, _carga, reintento) => {
            if (reintento) this.reconexion.next();
          },
        },
      }),
    );
    return this.cliente;
  }
}
