import { inject, Signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Apollo } from 'apollo-angular';
import { auditTime, EMPTY, merge, retry, switchMap } from 'rxjs';
import { Suscripciones } from '../../core/graphql/suscripciones';
import { Inventario_StockDocument } from '../../graphql/inventario.generated';

const AGRUPAR_MS = 500;
const REINTENTO_MS = 30_000;

/**
 * Llama a `recargar` cuando cambia el stock del establecimiento, una sola vez si llegan varios avisos seguidos (R551), y
 * tras reconectar, porque en el corte pudo perderse alguno.
 */
export function alCambiarStock(establecimientoId: Signal<string>, recargar: () => void): void {
  const apollo = inject(Apollo);
  const avisos = toObservable(establecimientoId).pipe(
    switchMap((id) =>
      id
        ? apollo
            .subscribe({
              query: Inventario_StockDocument,
              variables: { establecimientoId: id },
              fetchPolicy: 'no-cache',
            })
            .pipe(retry({ delay: REINTENTO_MS }))
        : EMPTY,
    ),
  );
  merge(avisos, inject(Suscripciones).reconectado)
    .pipe(auditTime(AGRUPAR_MS), takeUntilDestroyed())
    .subscribe(recargar);
}
