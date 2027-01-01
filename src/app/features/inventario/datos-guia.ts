import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { map, startWith, switchMap } from 'rxjs';
import { InputText } from 'primeng/inputtext';
import { Contexto } from '../../core/contexto/contexto';
import { consultar } from '../../core/graphql/consulta';
import { Clientes_TiposDocumentoDocument } from '../../graphql/clientes.generated';
import { Campo } from '../../ui/campo';
import { CampoNumerico } from '../../ui/campo-numerico';
import { NO_DOMICILIADO, RUC } from '../clientes/documento';
import { ajustarGuia, Guia } from './movimiento.formulario';

/** Guía de remisión de una transferencia (H-INV-06): si se emite y sus datos de traslado. La emite Facturación. */
@Component({
  selector: 'sv-datos-guia',
  imports: [ReactiveFormsModule, InputText, Campo, CampoNumerico],
  templateUrl: './datos-guia.html',
  styleUrl: './datos-guia.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DatosGuia {
  readonly guia = input.required<Guia>();

  /** Sin facturación electrónica, la API rechaza la guía (R632). */
  protected readonly disponible = inject(Contexto).tieneModulo('facturacionElectronica');
  private readonly valor = toSignal(
    toObservable(this.guia).pipe(
      switchMap((guia) =>
        guia.valueChanges.pipe(
          startWith(null),
          map(() => guia.getRawValue()),
        ),
      ),
    ),
  );
  protected readonly pedida = computed(() => this.valor()?.requerida ?? false);
  protected readonly publico = computed(() => this.valor()?.datosTraslado.modalidad === '01');
  private readonly documentos = consultar(Clientes_TiposDocumentoDocument, () =>
    this.pedida() ? {} : undefined,
  );
  protected readonly tipos = computed(() =>
    (this.documentos.datos()?.tiposDocumentoIdentidad ?? []).filter(
      ({ codigo }) => codigo !== RUC && codigo !== NO_DOMICILIADO,
    ),
  );

  protected ajustar(): void {
    ajustarGuia(this.guia(), true);
  }

  /** El número se valida según su tipo. */
  protected revisarNumero(): void {
    this.guia().controls.datosTraslado.controls.conductor.controls.numeroDocumento.updateValueAndValidity();
  }
}
