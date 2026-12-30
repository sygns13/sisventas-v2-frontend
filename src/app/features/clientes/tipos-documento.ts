import { computed, Injectable } from '@angular/core';
import { consultar } from '../../core/graphql/consulta';
import { Clientes_TiposDocumentoDocument } from '../../graphql/clientes.generated';

/** Catálogo 06: no cambia durante la sesión, así que se lee una vez. */
@Injectable({ providedIn: 'root' })
export class TiposDocumento {
  readonly consulta = consultar(Clientes_TiposDocumentoDocument, () => ({}));
  readonly lista = computed(() => this.consulta.datos()?.tiposDocumentoIdentidad ?? []);
}
