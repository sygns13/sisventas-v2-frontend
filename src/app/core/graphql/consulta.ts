import { computed, inject, linkedSignal, signal, Signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { CombinedGraphQLErrors, OperationVariables } from '@apollo/client';
import type { TypedDocumentNode } from '@graphql-typed-document-node/core';
import { Apollo } from 'apollo-angular';
import { map } from 'rxjs';

export interface Consulta<T> {
  /** Lo último recibido; al cambiar las variables, sigue el anterior hasta que llega el nuevo. */
  readonly datos: Signal<T | undefined>;
  readonly cargando: Signal<boolean>;
  readonly fallo: Signal<boolean>;
  /** `extensions.code` de los errores parciales (p. ej. SIN_PRECIO), con datos o sin ellos. */
  readonly codigos: Signal<readonly string[]>;
  /** Falló porque el servicio no lo permite (FORBIDDEN): su mensaje. */
  readonly prohibido: Signal<string | undefined>;
  recargar(): void;
}

/**
 * Lectura de una pantalla: se repite cuando cambian sus variables, y con `undefined` no consulta. Va siempre a la red:
 * los comandos son REST y Apollo no se entera de lo que cambian.
 */
export function consultar<T, V extends OperationVariables>(
  documento: TypedDocumentNode<T, V> | (() => TypedDocumentNode<T, V>),
  variables: () => V | undefined,
): Consulta<T> {
  const apollo = inject(Apollo);
  // No es `reload()`: con una lectura en curso no hace nada, y un aviso de cambio se perdería
  const vez = signal(0);
  const recurso = rxResource({
    params: () => {
      const actuales = variables();
      return actuales && { actuales, vez: vez() };
    },
    stream: ({ params }) =>
      apollo
        .query<T, V>({
          query: typeof documento === 'function' ? documento() : documento,
          variables: params.actuales,
          fetchPolicy: 'network-only',
          errorPolicy: 'all',
        })
        .pipe(
          map(({ data, error }) => {
            if (!data) throw new Error('Respuesta sin datos', { cause: error });
            const errores = CombinedGraphQLErrors.is(error) ? error.errors : [];
            const codigos = errores.map((e) => {
              const codigo = e.extensions?.['code'];
              return typeof codigo === 'string' ? codigo : '';
            });
            return { datos: data as T, codigos };
          }),
        ),
  });
  const actual = computed(() => (recurso.hasValue() ? recurso.value() : undefined));
  const ultimo = linkedSignal<ReturnType<typeof actual>, ReturnType<typeof actual>>({
    source: actual,
    computation: (nuevo, previo) => nuevo ?? previo?.value,
  });
  return {
    datos: computed(() => ultimo()?.datos),
    cargando: recurso.isLoading,
    fallo: computed(() => recurso.status() === 'error'),
    codigos: computed(() => ultimo()?.codigos ?? []),
    prohibido: computed(() => {
      const causa = recurso.error()?.cause;
      return CombinedGraphQLErrors.is(causa)
        ? causa.errors.find((e) => e.extensions?.['code'] === 'FORBIDDEN')?.message
        : undefined;
    }),
    recargar: () => {
      vez.update((n) => n + 1);
    },
  };
}
