import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  Injector,
  input,
  linkedSignal,
  runInInjectionContext,
  signal,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonDirective } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { firstValueFrom } from 'rxjs';
import { consultar } from '../../core/graphql/consulta';
import { Comando, Intento } from '../../core/http/comando';
import { conVersion } from '../../core/http/idempotencia';
import { Permisos } from '../../core/sesion/permisos';
import { Catalogo_UnidadesSunatDocument } from '../../graphql/maestros.generated';
import { Buscador } from '../../ui/buscador';
import { Campo } from '../../ui/campo';
import { CampoNumerico } from '../../ui/campo-numerico';
import { ChipEstado } from '../../ui/chip-estado';
import { DialogoFormulario } from '../../ui/dialogo-formulario';
import { EncabezadoPagina } from '../../ui/encabezado-pagina';
import { FalloCarga } from '../../ui/fallo-carga';
import { ResumenProblema } from '../../ui/resumen-problema';
import { Secciones } from '../../ui/secciones';
import { Celda, Columna, TablaPaginada } from '../../ui/tabla-paginada';
import { conTexto } from '../../ui/validadores';
import { ACTIVO, Estado } from '../filtros';
import { comandosDe, DEFINICIONES, Maestro, Recurso } from './maestros.definicion';
import { SECCIONES_CATALOGO } from './secciones';

/** Categorías, marcas, presentaciones y unidades de medida (H-CAT-02): la ruta dice cuál. */
@Component({
  selector: 'sv-maestros',
  imports: [
    ReactiveFormsModule,
    ButtonDirective,
    InputText,
    Buscador,
    Campo,
    CampoNumerico,
    Celda,
    ChipEstado,
    DialogoFormulario,
    EncabezadoPagina,
    FalloCarga,
    ResumenProblema,
    Secciones,
    TablaPaginada,
  ],
  templateUrl: './maestros.html',
  host: { class: 'sv-pagina' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Maestros {
  readonly recurso = input.required<Recurso>();

  private readonly inyector = inject(Injector);
  protected readonly puedeEditar = inject(Permisos).puede('catalogo:editar');
  protected readonly secciones = SECCIONES_CATALOGO;
  protected readonly definicion = computed(() => DEFINICIONES[this.recurso()]);
  protected readonly esUnidad = computed(() => this.recurso() === 'unidades');
  private readonly api = computed(() =>
    runInInjectionContext(this.inyector, () => comandosDe(this.recurso())),
  );
  protected readonly columnas = computed<readonly Columna[]>(() => [
    { clave: 'nombre', titulo: 'Nombre', ancho: this.esUnidad() ? '30%' : '55%' },
    ...(this.esUnidad()
      ? [
          { clave: 'abreviatura', titulo: 'Abreviatura' },
          { clave: 'codigoSunat', titulo: 'Código SUNAT' },
          { clave: 'factorSugerido', titulo: 'Factor sugerido', numerica: true },
        ]
      : []),
    { clave: 'estado', titulo: 'Estado' },
    ...(this.puedeEditar ? [{ clave: 'acciones', titulo: 'Acciones', numerica: true }] : []),
  ]);

  protected readonly busqueda = signal('');
  protected readonly estado = signal<Estado>('todos');
  protected readonly pagina = linkedSignal({
    source: () => [this.busqueda(), this.estado()],
    computation: () => 0,
  });
  /** El documento cambia con la ruta, pero cada ruta crea su componente: se lee una vez, al consultar. */
  protected readonly consulta = consultar(
    () => this.definicion().documento,
    () => ({
      buscar: this.busqueda() || null,
      activo: ACTIVO[this.estado()],
      pagina: this.pagina(),
    }),
  );
  protected readonly sunat = consultar(Catalogo_UnidadesSunatDocument, () =>
    this.esUnidad() && this.puedeEditar ? {} : undefined,
  );

  protected readonly formulario = new FormGroup({
    nombre: new FormControl('', {
      nonNullable: true,
      validators: [conTexto, Validators.maxLength(250)],
    }),
    abreviatura: new FormControl('', { nonNullable: true }),
    codigoSunat: new FormControl('', { nonNullable: true }),
    factorSugerido: new FormControl('', { nonNullable: true }),
  });
  protected readonly dialogo = signal(false);
  protected readonly editado = signal<Maestro | null>(null);
  protected readonly guardado = new Comando();
  /** Activar y desactivar, desde la tabla. */
  protected readonly cambio = new Comando();
  private readonly intento = new Intento();

  protected abrir(maestro: Maestro | null): void {
    const { abreviatura, codigoSunat } = this.formulario.controls;
    for (const control of [abreviatura, codigoSunat]) {
      control.setValidators(this.esUnidad() ? conTexto : null);
    }
    this.editado.set(maestro);
    this.formulario.reset({
      nombre: maestro?.nombre ?? '',
      abreviatura: maestro?.abreviatura ?? '',
      codigoSunat: maestro?.codigoSunat ?? '',
      factorSugerido: maestro?.factorSugerido ?? '',
    });
    this.guardado.rechazo.set(null);
    this.cambio.rechazo.set(null);
    this.dialogo.set(true);
  }

  protected async guardar(): Promise<void> {
    this.formulario.markAllAsTouched();
    if (this.formulario.invalid) return;
    const { nombre, abreviatura, codigoSunat, factorSugerido } = this.formulario.getRawValue();
    const datos = this.esUnidad()
      ? {
          nombre: nombre.trim(),
          abreviatura: abreviatura.trim(),
          codigoSunat,
          factorSugerido: factorSugerido || null,
        }
      : { nombre: nombre.trim() };
    const editado = this.editado();
    const listo = await this.guardado.ejecutar(
      () =>
        editado
          ? firstValueFrom(
              this.api().modificar(editado.id, datos, { headers: conVersion(editado.version) }),
            )
          : this.intento.enviar(datos, (cuerpo, o) => this.api().crear(cuerpo, o)),
      { formulario: this.formulario },
    );
    const rechazo = this.guardado.rechazo();
    // Otro usuario lo cambió: se cierra para volver a abrirlo con la versión actual
    if (rechazo?.problema.status === 412) this.cambio.rechazo.set(rechazo);
    else if (!listo) return;
    this.dialogo.set(false);
    this.consulta.recargar();
  }

  protected async alternar({ id, activo }: Maestro): Promise<void> {
    await this.cambio.ejecutar(() =>
      firstValueFrom(activo ? this.api().desactivar(id) : this.api().activar(id)),
    );
    this.consulta.recargar();
  }
}
