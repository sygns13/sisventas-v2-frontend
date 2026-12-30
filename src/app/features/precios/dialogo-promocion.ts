import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { ButtonDirective } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { PromocionesService } from '@api/precios/promociones/promociones.service';
import { Comando, Intento } from '../../core/http/comando';
import { Rechazo } from '../../core/http/errores';
import { conVersion } from '../../core/http/idempotencia';
import { Campo } from '../../ui/campo';
import { CampoNumerico } from '../../ui/campo-numerico';
import { DialogoFormulario } from '../../ui/dialogo-formulario';
import { ResumenProblema } from '../../ui/resumen-problema';
import { Selector } from '../../ui/selector';
import { Opciones } from '../opciones';
import { CasillasEstablecimientos, Local } from './casillas-establecimientos';
import { ajustar, crearFormulario, leer, llenar } from './promocion.formulario';
import { Promocion, TIPOS } from './reglas';
import type { Ejemplo } from './simulador';

/** Nueva y editar promoción (06-precios-promociones §7). Al guardar propone un caso para el simulador. */
@Component({
  selector: 'sv-dialogo-promocion',
  imports: [
    ReactiveFormsModule,
    ButtonDirective,
    InputText,
    Campo,
    CampoNumerico,
    CasillasEstablecimientos,
    DialogoFormulario,
    ResumenProblema,
    Selector,
  ],
  templateUrl: './dialogo-promocion.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DialogoPromocion {
  readonly locales = input<readonly Local[]>([]);
  /** El caso que muestra el beneficio, o null si la promoción no nombra un producto. */
  readonly guardada = output<Ejemplo | null>();
  /** No se pudo abrir, u otro usuario la cambió y hay que abrirla otra vez con los datos actuales. */
  readonly rechazada = output<Rechazo>();

  private readonly api = inject(PromocionesService);
  protected readonly opciones = inject(Opciones);
  protected readonly tipos = TIPOS;
  protected readonly visible = signal(false);
  protected readonly promocion = signal<Promocion | null>(null);
  protected readonly formulario = crearFormulario();
  protected readonly regla = this.formulario.controls.regla.controls;
  protected readonly comando = new Comando();
  private readonly intento = new Intento();

  async abrir(promocion: Promocion | null): Promise<void> {
    if (!(await this.comando.ejecutar(() => llenar(this.formulario, promocion, this.opciones)))) {
      const rechazo = this.comando.rechazo();
      if (rechazo) this.rechazada.emit(rechazo);
      return;
    }
    this.promocion.set(promocion);
    this.visible.set(true);
  }

  protected ajustar(): void {
    ajustar(this.formulario);
  }

  protected async guardar(): Promise<void> {
    this.formulario.markAllAsTouched();
    if (this.formulario.invalid) return;
    const previa = this.promocion();
    const datos = leer(this.formulario, previa);
    await this.enviar(() =>
      previa
        ? firstValueFrom(
            this.api.modificarPromocion(previa.id, datos, { headers: conVersion(previa.version) }),
          )
        : this.intento.enviar(datos, (cuerpo, o) => this.api.crearPromocion(cuerpo, o)),
    );
  }

  protected async alternarPausa({ id, estado }: Promocion): Promise<void> {
    await this.enviar(() =>
      firstValueFrom(
        estado === 'PAUSADA' ? this.api.reanudarPromocion(id) : this.api.pausarPromocion(id),
      ),
    );
  }

  private async enviar(accion: () => Promise<unknown>): Promise<void> {
    const listo = await this.comando.ejecutar(accion, { formulario: this.formulario });
    const rechazo = this.comando.rechazo();
    if (rechazo?.problema.status === 412) {
      this.visible.set(false);
      this.rechazada.emit(rechazo);
    } else if (listo) {
      this.visible.set(false);
      this.guardada.emit(this.ejemplo());
    }
  }

  private ejemplo(): Ejemplo | null {
    const { tipo, regla } = this.formulario.getRawValue();
    switch (tipo) {
      case 'VOLUMEN':
        return (
          regla.productoId && {
            producto: regla.productoId,
            cantidad: regla.cantidadMinimaBase,
            otros: [],
          }
        );
      case 'COMBO':
        return (
          regla.productoBeneficiadoId && {
            producto: regla.productoBeneficiadoId,
            cantidad: '1',
            otros: regla.requiereProductos,
          }
        );
      case 'PRODUCTO': {
        const [producto] = regla.productoIds;
        return producto ? { producto, cantidad: '1', otros: [] } : null;
      }
      default:
        return null;
    }
  }
}
