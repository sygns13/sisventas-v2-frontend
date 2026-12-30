import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import {
  AbstractControl,
  FormArray,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
} from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { ButtonDirective } from 'primeng/button';
import { PoliticaDescuentoService } from '@api/precios/politica-descuento/politica-descuento.service';
import type { TopeDescuento } from '@api/precios/modelo';
import { consultar } from '../../core/graphql/consulta';
import { Comando } from '../../core/http/comando';
import { Permisos } from '../../core/sesion/permisos';
import { Precios_PoliticaDocument } from '../../graphql/precios.generated';
import { Campo } from '../../ui/campo';
import { CampoNumerico } from '../../ui/campo-numerico';
import { EncabezadoPagina } from '../../ui/encabezado-pagina';
import { FalloCarga } from '../../ui/fallo-carga';
import { ResumenProblema } from '../../ui/resumen-problema';
import { Secciones } from '../../ui/secciones';
import { SECCIONES_PRECIOS } from './secciones';

/** Roles que emiten ventas: los únicos a los que se les aplica un tope (PRE-R6). */
const ROLES: Record<string, string> = {
  'empresa-owner': 'Propietario',
  'empresa-admin': 'Administrador',
  vendedor: 'Vendedor',
  cajero: 'Cajero',
};

const hastaCien = ({ value }: AbstractControl<string>) =>
  Number(value) > 100 ? { maximo: 'Hasta 100 %.' } : null;

/** Tope del descuento manual por rol (06-precios-promociones PRE-R6). */
@Component({
  selector: 'sv-politica-descuento',
  imports: [
    ReactiveFormsModule,
    ButtonDirective,
    Campo,
    CampoNumerico,
    EncabezadoPagina,
    FalloCarga,
    ResumenProblema,
    Secciones,
  ],
  template: `
    <sv-encabezado-pagina area="Precios y promociones" titulo="Descuento manual" />
    <sv-secciones etiqueta="Precios y promociones" [secciones]="secciones" />
    @if (consulta.fallo()) {
      <sv-fallo-carga (reintentar)="consulta.recargar()" />
    }
    <form class="sv-panel" novalidate [formGroup]="formulario" (ngSubmit)="guardar()">
      <p class="sv-tenue">
        Descuento máximo que cada rol puede dar en una línea de venta. Vacío: sin tope. Si alguien
        tiene varios roles, rige el más alto.
      </p>
      <div class="sv-rejilla" formArrayName="topes">
        @for (rol of visibles(); track rol.indice) {
          <sv-campo [etiqueta]="rol.nombre + ' (%)'" opcional>
            <sv-campo-numerico tipo="cantidad" [decimales]="2" [formControlName]="rol.indice" />
          </sv-campo>
        }
      </div>
      <sv-resumen-problema
        [problema]="comando.rechazo()?.problema ?? null"
        [sueltos]="comando.rechazo()?.sueltos ?? []"
      />
      @if (puedeEditar) {
        <div class="acciones">
          <span role="status">{{ guardado() ? 'Topes guardados.' : '' }}</span>
          <button pButton type="submit" [disabled]="comando.ocupado() || visibles().length === 0">
            Guardar
          </button>
        </div>
      }
    </form>
  `,
  styles: `
    p {
      margin: 0 0 16px;
    }
    .acciones {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 16px;
      margin-top: 20px;
      font-size: 14px;
      font-weight: 600;
      color: var(--sv-chip-ok-fg);
    }
  `,
  host: { class: 'sv-pagina' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PoliticaDescuento {
  private readonly api = inject(PoliticaDescuentoService);
  protected readonly puedeEditar = inject(Permisos).puede('precios:editar');
  protected readonly secciones = SECCIONES_PRECIOS;
  protected readonly consulta = consultar(Precios_PoliticaDocument, () => ({}));
  protected readonly formulario = new FormGroup({
    topes: new FormArray<FormControl<string>>([]),
  });
  protected readonly comando = new Comando();
  protected readonly guardado = signal(false);
  private readonly roles = signal<readonly string[]>([]);
  protected readonly visibles = computed(() =>
    this.roles().flatMap((rol, indice) => {
      const nombre = ROLES[rol];
      return nombre ? [{ indice, nombre }] : [];
    }),
  );

  constructor() {
    effect(() => {
      const politica = this.consulta.datos()?.politicaDescuento;
      if (!politica) return;
      const { topes } = this.formulario.controls;
      topes.clear();
      for (const { topePorcentaje } of politica) {
        topes.push(
          new FormControl(
            { value: topePorcentaje ?? '', disabled: !this.puedeEditar },
            { nonNullable: true, validators: hastaCien },
          ),
        );
      }
      this.roles.set(politica.map(({ rol }) => rol));
    });
  }

  /** Se envían los seis roles: uno ausente quedaría sin tope. */
  protected async guardar(): Promise<void> {
    this.formulario.markAllAsTouched();
    this.guardado.set(false);
    if (this.formulario.invalid) return;
    const valores = this.formulario.getRawValue().topes;
    const topes = this.roles().map((rol, i) => ({
      rol: rol as TopeDescuento['rol'],
      topePorcentaje: valores[i]?.trim() === '' ? null : (valores[i] ?? null),
    }));
    const listo = await this.comando.ejecutar(
      () => firstValueFrom(this.api.guardarPoliticaDescuento({ topes })),
      { formulario: this.formulario },
    );
    this.guardado.set(listo);
    if (listo) this.consulta.recargar();
  }
}
