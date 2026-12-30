import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ButtonDirective } from 'primeng/button';
import { firstValueFrom, Subscription, take, takeWhile, timer } from 'rxjs';
import { ClientesService } from '@api/clientes/clientes/clientes.service';
import { CondicionSunatService } from '@api/clientes/condicion-sunat/condicion-sunat.service';
import { consultar } from '../../core/graphql/consulta';
import { Comando } from '../../core/http/comando';
import type { Rechazo } from '../../core/http/errores';
import { Permisos } from '../../core/sesion/permisos';
import {
  Clientes_DetalleDocument,
  Clientes_ListadoDocument,
} from '../../graphql/clientes.generated';
import { Buscador } from '../../ui/buscador';
import { ChipEstado } from '../../ui/chip-estado';
import { EncabezadoPagina } from '../../ui/encabezado-pagina';
import { FalloCarga } from '../../ui/fallo-carga';
import { fechaEnLima, fechaLarga } from '../../ui/fechas';
import { ImportePipe } from '../../ui/importe.pipe';
import type { Problema } from '../../ui/problema';
import { ResumenProblema } from '../../ui/resumen-problema';
import { Celda, Columna, TablaPaginada } from '../../ui/tabla-paginada';
import { ACTIVO, Estado } from '../filtros';
import type { Cliente } from './cliente.formulario';
import { DialogoCliente } from './dialogo-cliente';
import { RUC } from './documento';
import {
  chipDetalle,
  condicion,
  documento,
  estadoCredito,
  notaCredito,
  porcentajeUsado,
} from './presentacion';

/** La consulta a SUNAT corre en segundo plano (el servicio la atiende cada 5 s): se relee mientras no llega. */
const RELEER_CADA = 2000;
const RELECTURAS = 6;

/** Clientes (05-clientes §7): listado y detalle del elegido. Última compra y comprobantes: con 09 (14 T9). */
@Component({
  selector: 'sv-clientes',
  imports: [
    ButtonDirective,
    Buscador,
    Celda,
    ChipEstado,
    DialogoCliente,
    EncabezadoPagina,
    FalloCarga,
    ImportePipe,
    ResumenProblema,
    TablaPaginada,
  ],
  templateUrl: './clientes.html',
  styleUrl: './clientes.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Clientes {
  private readonly api = inject(ClientesService);
  private readonly condiciones = inject(CondicionSunatService);
  private readonly alDestruir = inject(DestroyRef);
  protected readonly puedeEditar = inject(Permisos).puede('clientes:editar');
  protected readonly columnas: readonly Columna[] = [
    { clave: 'cliente', titulo: 'Cliente', ancho: '42%' },
    { clave: 'condicion', titulo: 'Condición SUNAT', ancho: '25%' },
    { clave: 'credito', titulo: 'Crédito usado' },
  ];
  protected readonly condicion = condicion;
  protected readonly documento = documento;
  protected readonly estadoCredito = estadoCredito;
  protected readonly porcentajeUsado = porcentajeUsado;
  protected readonly notaCredito = notaCredito;
  protected readonly chipDetalle = chipDetalle;

  protected readonly busqueda = signal('');
  protected readonly estado = signal<Estado>('activos');
  protected readonly pagina = linkedSignal({
    source: () => [this.busqueda(), this.estado()],
    computation: () => 0,
  });
  protected readonly consulta = consultar(Clientes_ListadoDocument, () => ({
    buscar: this.busqueda() || null,
    activo: ACTIVO[this.estado()],
    pagina: this.pagina(),
  }));
  protected readonly filas = computed(() => this.consulta.datos()?.clientes.items ?? []);

  /** El recién creado o uno repetido puede no estar en la página: vale hasta que cambian los filtros. */
  private readonly elegido = linkedSignal<unknown, string | null>({
    source: () => [this.busqueda(), this.estado(), this.pagina()],
    computation: () => null,
  });
  protected readonly elegidoId = computed(() => this.elegido() ?? this.filas()[0]?.id);
  protected readonly detalle = consultar(Clientes_DetalleDocument, () => {
    const id = this.elegidoId();
    return id ? { id } : undefined;
  });
  /** Al elegir otro, `datos` conserva el anterior hasta que llega el nuevo. */
  protected readonly cliente = computed(() => {
    const cliente = this.detalle.datos()?.cliente;
    return cliente?.id === this.elegidoId() ? cliente : undefined;
  });
  protected readonly consultadaEn = computed(() => {
    const instante = this.cliente()?.condicionConsultadaEn;
    return instante ? fechaLarga(fechaEnLima(instante)) : '';
  });

  /** Activar, desactivar y "Actualizar condición"; también el 412 del diálogo. */
  protected readonly cambio = new Comando();
  protected readonly aviso = signal('');
  private relecturas?: Subscription;

  protected elegir(id: string): void {
    this.elegido.set(id);
    this.cambio.rechazo.set(null);
    this.aviso.set('');
  }

  protected esRuc({ tipoDocumento }: Cliente): boolean {
    return tipoDocumento.codigo === RUC;
  }

  protected guardado(id: string): void {
    this.elegir(id);
    this.recargar();
    // Un RUC nuevo sin consulta previa: el servicio la tiene pendiente
    this.releer(
      id,
      (c) => this.esRuc(c) && c.condicionSunat === 'DESCONOCIDO' && !c.condicionConsultadaEn,
    );
  }

  protected rechazado(rechazo: Rechazo): void {
    this.cambio.rechazo.set(rechazo);
    this.recargar();
  }

  protected async alternar({ id, activo }: Cliente): Promise<void> {
    this.aviso.set('');
    await this.cambio.ejecutar(() =>
      firstValueFrom(activo ? this.api.desactivarCliente(id) : this.api.activarCliente(id)),
    );
    // Sigue a la vista, aunque el filtro ya no lo incluya
    this.elegido.set(id);
    this.recargar();
  }

  protected async actualizarCondicion({ id, condicionConsultadaEn }: Cliente): Promise<void> {
    this.aviso.set('');
    const listo = await this.cambio.ejecutar(() =>
      firstValueFrom(this.condiciones.actualizarCondicionSunat(id)),
    );
    if (listo) {
      this.aviso.set('Consulta enviada a SUNAT: la condición se actualizará en unos segundos.');
      this.releer(id, (c) => c.condicionConsultadaEn === condicionConsultadaEn);
    } else if ((this.cambio.rechazo()?.problema.status ?? 0) >= 500) {
      const problema: Problema = {
        title: 'La consulta a SUNAT no está disponible',
        detail: 'Vuelve a intentar más tarde o registra la condición a mano.',
      };
      this.cambio.rechazo.set({ problema, sueltos: [] });
    }
  }

  private recargar(): void {
    this.consulta.recargar();
    this.detalle.recargar();
  }

  /** Relee mientras el cliente siga elegido y `pendiente`; al terminar, también el listado. */
  private releer(id: string, pendiente: (cliente: Cliente) => boolean): void {
    this.relecturas?.unsubscribe();
    this.relecturas = timer(RELEER_CADA, RELEER_CADA)
      .pipe(
        take(RELECTURAS),
        takeWhile(() => {
          const cliente = this.cliente();
          return this.elegidoId() === id && (!cliente || pendiente(cliente));
        }),
        takeUntilDestroyed(this.alDestruir),
      )
      .subscribe({
        next: () => {
          this.recargar();
        },
        complete: () => {
          this.aviso.set('');
        },
      });
  }
}
