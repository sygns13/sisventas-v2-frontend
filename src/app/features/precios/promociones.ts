import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { ButtonDirective } from 'primeng/button';
import { Contexto } from '../../core/contexto/contexto';
import { consultar } from '../../core/graphql/consulta';
import { Rechazo } from '../../core/http/errores';
import { Permisos } from '../../core/sesion/permisos';
import { Promociones_ListadoDocument } from '../../graphql/promociones.generated';
import { ChipEstado } from '../../ui/chip-estado';
import { EncabezadoPagina } from '../../ui/encabezado-pagina';
import { FalloCarga } from '../../ui/fallo-carga';
import { fechaEnLima, periodo } from '../../ui/fechas';
import { ResumenProblema } from '../../ui/resumen-problema';
import { Secciones } from '../../ui/secciones';
import { Celda, Columna, TablaPaginada } from '../../ui/tabla-paginada';
import { DialogoPromocion } from './dialogo-promocion';
import { ultimoDia } from './promocion.formulario';
import { condicion, ESTADOS, Promocion, textoBeneficio } from './reglas';
import { SECCIONES_PRECIOS } from './secciones';
import { Ejemplo, Simulador } from './simulador';

/** Precios y promociones (06-precios-promociones §7): promociones y simulador. */
@Component({
  selector: 'sv-promociones',
  imports: [
    ButtonDirective,
    Celda,
    ChipEstado,
    DialogoPromocion,
    EncabezadoPagina,
    FalloCarga,
    ResumenProblema,
    Secciones,
    Simulador,
    TablaPaginada,
  ],
  templateUrl: './promociones.html',
  styleUrl: './promociones.scss',
  host: { class: 'sv-pagina' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Promociones {
  protected readonly puedeEditar = inject(Permisos).puede('precios:editar');
  protected readonly apagado = !inject(Contexto).tieneModulo('promociones');
  protected readonly secciones = SECCIONES_PRECIOS;
  protected readonly columnas: readonly Columna[] = [
    { clave: 'promocion', titulo: 'Promoción', ancho: '40%' },
    { clave: 'aplicaA', titulo: 'Aplica a', ancho: '23%' },
    { clave: 'vigencia', titulo: 'Vigencia', ancho: '20%' },
    { clave: 'estado', titulo: 'Estado' },
  ];
  protected readonly consulta = consultar(Promociones_ListadoDocument, () => ({}));
  protected readonly filas = computed(() =>
    (this.consulta.datos()?.promociones ?? []).map((promocion) => ({
      promocion,
      aplicaA: promocion.aplicaA,
      detalle: `${textoBeneficio(promocion.beneficio)} · ${condicion(promocion)}`,
      vigencia: periodo(fechaEnLima(promocion.vigenteDesde), ultimoDia(promocion.vigenteHasta)),
      estado: ESTADOS[promocion.estado],
    })),
  );
  protected readonly rechazo = signal<Rechazo | null>(null);
  private readonly simulador = viewChild.required(Simulador);
  private readonly dialogo = viewChild.required(DialogoPromocion);

  protected abrir(promocion: Promocion | null): void {
    this.rechazo.set(null);
    void this.dialogo().abrir(promocion);
  }

  protected alGuardar(ejemplo: Ejemplo | null): void {
    this.consulta.recargar();
    if (ejemplo) this.simulador().mostrar(ejemplo);
    else this.simulador().recargar();
  }

  protected alCambiar(rechazo: Rechazo): void {
    this.rechazo.set(rechazo);
    this.consulta.recargar();
  }
}
