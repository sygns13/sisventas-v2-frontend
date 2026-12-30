import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom, Observable } from 'rxjs';
import { ButtonDirective } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { ListasService } from '@api/precios/listas/listas.service';
import type { ListaDatos } from '@api/precios/modelo';
import { consultar } from '../../core/graphql/consulta';
import { Comando, Intento } from '../../core/http/comando';
import { conVersion } from '../../core/http/idempotencia';
import { Permisos } from '../../core/sesion/permisos';
import { Precios_ListasDocument, Precios_ListasQuery } from '../../graphql/precios.generated';
import { Campo } from '../../ui/campo';
import { ChipEstado } from '../../ui/chip-estado';
import { DialogoFormulario } from '../../ui/dialogo-formulario';
import { EncabezadoPagina } from '../../ui/encabezado-pagina';
import { FalloCarga } from '../../ui/fallo-carga';
import { fechaEnLima, fechaLarga } from '../../ui/fechas';
import { ResumenProblema } from '../../ui/resumen-problema';
import { Secciones } from '../../ui/secciones';
import { Celda, Columna, TablaPaginada } from '../../ui/tabla-paginada';
import { conTexto } from '../../ui/validadores';
import { CasillasEstablecimientos } from './casillas-establecimientos';
import { SECCIONES_PRECIOS } from './secciones';

type Lista = Precios_ListasQuery['listasPrecios'][number];

/** Listas de precios (H-PRE-01). Las reglas de la predeterminada las aplica el servicio: aquí se muestra su 422. */
@Component({
  selector: 'sv-listas',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    ButtonDirective,
    InputText,
    Campo,
    CasillasEstablecimientos,
    Celda,
    ChipEstado,
    DialogoFormulario,
    EncabezadoPagina,
    FalloCarga,
    ResumenProblema,
    Secciones,
    TablaPaginada,
  ],
  templateUrl: './listas.html',
  styleUrl: './listas.scss',
  host: { class: 'sv-pagina' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Listas {
  private readonly api = inject(ListasService);
  protected readonly puedeEditar = inject(Permisos).puede('precios:editar');
  protected readonly secciones = SECCIONES_PRECIOS;
  protected readonly columnas: readonly Columna[] = [
    { clave: 'nombre', titulo: 'Lista', ancho: '26%' },
    { clave: 'impuesto', titulo: 'Precios' },
    { clave: 'establecimientos', titulo: 'Establecimientos', ancho: '20%' },
    { clave: 'vigencia', titulo: 'Vigencia' },
    { clave: 'estado', titulo: 'Estado' },
    ...(this.puedeEditar ? [{ clave: 'acciones', titulo: 'Acciones', numerica: true }] : []),
  ];
  protected readonly consulta = consultar(Precios_ListasDocument, () => ({}));
  protected readonly filas = computed(() => {
    const { listasPrecios = [], establecimientos = [] } = this.consulta.datos() ?? {};
    const nombres = new Map(establecimientos.map(({ id, nombre }) => [id, nombre]));
    return listasPrecios.map((lista) => ({
      lista,
      impuesto: lista.incluyeImpuesto ? 'Con IGV' : 'Sin IGV',
      establecimientos:
        lista.establecimientoIds.map((id) => nombres.get(id) ?? 'No encontrado').join(', ') ||
        'Todos',
      vigencia: lista.vigenteHasta
        ? `${fechaLarga(lista.vigenteDesde)} – ${fechaLarga(lista.vigenteHasta)}`
        : `Desde ${fechaLarga(lista.vigenteDesde)}`,
    }));
  });

  protected readonly formulario = new FormGroup({
    nombre: new FormControl('', {
      nonNullable: true,
      validators: [conTexto, Validators.maxLength(150)],
    }),
    incluyeImpuesto: new FormControl(false, { nonNullable: true }),
    derivarPorFactor: new FormControl(false, { nonNullable: true }),
    redondeoDerivado: new FormControl<Lista['redondeoDerivado']>('TRUNCAR_2', {
      nonNullable: true,
    }),
    vigenteDesde: new FormControl('', { nonNullable: true, validators: conTexto }),
    vigenteHasta: new FormControl('', { nonNullable: true }),
    establecimientoIds: new FormControl<readonly string[]>([], { nonNullable: true }),
  });
  protected readonly dialogo = signal(false);
  protected readonly editada = signal<Lista | null>(null);
  protected readonly guardado = new Comando();
  protected readonly cambio = new Comando();
  private readonly intento = new Intento();

  protected abrir(lista: Lista | null): void {
    this.editada.set(lista);
    this.guardado.rechazo.set(null);
    this.cambio.rechazo.set(null);
    this.formulario.reset({
      nombre: lista?.nombre ?? '',
      incluyeImpuesto: lista?.incluyeImpuesto ?? false,
      derivarPorFactor: lista?.derivarPorFactor ?? false,
      redondeoDerivado: lista?.redondeoDerivado ?? 'TRUNCAR_2',
      vigenteDesde: lista?.vigenteDesde ?? fechaEnLima(),
      vigenteHasta: lista?.vigenteHasta ?? '',
      establecimientoIds: lista?.establecimientoIds ?? [],
    });
    this.dialogo.set(true);
  }

  protected async guardar(): Promise<void> {
    this.formulario.markAllAsTouched();
    if (this.formulario.invalid) return;
    const valores = this.formulario.getRawValue();
    const datos: ListaDatos = {
      ...valores,
      nombre: valores.nombre.trim(),
      vigenteHasta: valores.vigenteHasta || null,
      establecimientoIds: [...valores.establecimientoIds],
    };
    const editada = this.editada();
    const listo = await this.guardado.ejecutar(
      () =>
        editada
          ? firstValueFrom(
              this.api.modificarLista(editada.id, datos, { headers: conVersion(editada.version) }),
            )
          : this.intento.enviar(datos, (cuerpo, o) => this.api.crearLista(cuerpo, o)),
      { formulario: this.formulario },
    );
    const rechazo = this.guardado.rechazo();
    // Otro usuario la cambió: se cierra para volver a abrirla con la versión actual
    if (rechazo?.problema.status === 412) this.cambio.rechazo.set(rechazo);
    else if (!listo) return;
    this.dialogo.set(false);
    this.consulta.recargar();
  }

  protected predeterminar({ id }: Lista): Promise<void> {
    return this.cambiar(this.api.predeterminarLista(id));
  }

  protected alternar({ id, activo }: Lista): Promise<void> {
    return this.cambiar(activo ? this.api.desactivarLista(id) : this.api.activarLista(id));
  }

  private async cambiar(comando: Observable<unknown>): Promise<void> {
    await this.cambio.ejecutar(() => firstValueFrom(comando));
    this.consulta.recargar();
  }
}
