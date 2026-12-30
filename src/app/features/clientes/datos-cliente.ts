import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { ButtonDirective } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { firstValueFrom } from 'rxjs';
import { CondicionSunatService } from '@api/clientes/condicion-sunat/condicion-sunat.service';
import { Comando } from '../../core/http/comando';
import { Campo } from '../../ui/campo';
import { FalloCarga } from '../../ui/fallo-carga';
import type { Problema } from '../../ui/problema';
import { ResumenProblema } from '../../ui/resumen-problema';
import { FormularioCliente, MAX_CORREOS, nuevoCorreo } from './cliente.formulario';
import { NO_DOMICILIADO, normalizarDocumento, RUC } from './documento';
import { contribuyente } from './presentacion';
import { TiposDocumento } from './tipos-documento';

/** Campos de un cliente, comunes al diálogo de Clientes y al alta rápida de Nueva venta (05-clientes §7). */
@Component({
  selector: 'sv-datos-cliente',
  imports: [ReactiveFormsModule, ButtonDirective, InputText, Campo, FalloCarga, ResumenProblema],
  templateUrl: './datos-cliente.html',
  styleUrl: './datos-cliente.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DatosCliente {
  readonly formulario = input.required<FormularioCliente>();
  /** Solo documento, nombre, dirección y un correo. */
  readonly minimos = input(false, { transform: booleanAttribute });

  private readonly api = inject(CondicionSunatService);
  protected readonly catalogo = inject(TiposDocumento);
  protected readonly tipo = signal('');
  protected readonly esRuc = computed(() => this.tipo() === RUC);
  protected readonly tipos = computed(() => {
    const actual = this.formulario().controls.tipoDocumento.value;
    return this.catalogo
      .lista()
      .filter(({ codigo }) => codigo !== NO_DOMICILIADO || codigo === actual);
  });

  protected readonly consulta = new Comando();
  protected readonly hallado = signal('');
  protected readonly correos = signal<FormularioCliente['controls']['listaCorreos']['controls']>(
    [],
  );
  protected readonly maximo = computed(() => (this.minimos() ? 1 : MAX_CORREOS));
  protected readonly problema = computed<Problema | null>(() => {
    const problema = this.consulta.rechazo()?.problema;
    if (!problema) return null;
    return (problema.status ?? 0) >= 500
      ? {
          title: 'La consulta a SUNAT no está disponible',
          detail: 'Escribe los datos a mano; la condición se consultará después.',
        }
      : problema;
  });

  constructor() {
    effect(() => {
      const { tipoDocumento, numeroDocumento, listaCorreos } = this.formulario().controls;
      this.catalogo.lista(); // las longitudes de los demás tipos
      this.tipo.set(tipoDocumento.value);
      this.correos.set([...listaCorreos.controls]);
      numeroDocumento.updateValueAndValidity();
    });
  }

  protected cambiarTipo(): void {
    const { tipoDocumento, numeroDocumento } = this.formulario().controls;
    this.tipo.set(tipoDocumento.value);
    numeroDocumento.updateValueAndValidity();
    this.olvidarConsulta();
  }

  protected olvidarConsulta(): void {
    this.hallado.set('');
    this.consulta.rechazo.set(null);
  }

  protected async consultarSunat(): Promise<void> {
    const { numeroDocumento, nombre, direccion, ubigeo } = this.formulario().controls;
    numeroDocumento.markAsTouched();
    if (numeroDocumento.invalid) return;
    const ruc = normalizarDocumento(numeroDocumento.value);
    this.hallado.set('');
    await this.consulta.ejecutar(async () => {
      const datos = await firstValueFrom(this.api.consultarContribuyente(ruc));
      // El usuario siguió escribiendo: ya es otro documento
      if (!this.esRuc() || normalizarDocumento(numeroDocumento.value) !== ruc) return;
      nombre.setValue(datos.razonSocial);
      nombre.markAsDirty();
      // El proveedor puede no dar el domicilio
      if (datos.direccion) {
        direccion.setValue(datos.direccion.trim());
        ubigeo.setValue(datos.ubigeo ?? '');
      }
      this.hallado.set(contribuyente(datos.condicionSunat, datos.estadoContribuyente));
    });
  }

  protected agregarCorreo(): void {
    const { listaCorreos } = this.formulario().controls;
    listaCorreos.push(nuevoCorreo());
    this.correos.set([...listaCorreos.controls]);
  }

  protected quitarCorreo(indice: number): void {
    const { listaCorreos } = this.formulario().controls;
    listaCorreos.removeAt(indice);
    listaCorreos.markAsDirty();
    this.correos.set([...listaCorreos.controls]);
  }
}
