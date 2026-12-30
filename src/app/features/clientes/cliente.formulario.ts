import { FormArray, FormControl, FormGroup, Validators } from '@angular/forms';
import type { ClienteDatos } from '@api/clientes/modelo';
import type { Clientes_DetalleQuery } from '../../graphql/clientes.generated';
import { conTexto } from '../../ui/validadores';
import { documentoValido, normalizarDocumento, RUC, TipoDocumento } from './documento';

export type Cliente = NonNullable<Clientes_DetalleQuery['cliente']>;
export type FormularioCliente = ReturnType<typeof crearFormulario>;

export const MAX_CORREOS = 3;

export const nuevoCorreo = (valor = '') =>
  new FormControl(valor, {
    nonNullable: true,
    validators: [Validators.email, Validators.maxLength(254)],
  });

export function crearFormulario(tipos: () => readonly TipoDocumento[]) {
  const texto = (maximo: number) =>
    new FormControl('', { nonNullable: true, validators: Validators.maxLength(maximo) });
  return new FormGroup({
    tipoDocumento: new FormControl<string>(RUC, { nonNullable: true }),
    numeroDocumento: new FormControl('', {
      nonNullable: true,
      validators: documentoValido(tipos),
    }),
    nombre: new FormControl('', {
      nonNullable: true,
      validators: [conTexto, Validators.maxLength(500)],
    }),
    direccion: texto(500),
    /** Sin campo propio: llega con la consulta a SUNAT y se conserva al editar. */
    ubigeo: texto(6),
    telefono: texto(25),
    /** No se llama `correos` a propósito: el servicio no dice cuál falla, y así el error va al resumen. */
    listaCorreos: new FormArray([nuevoCorreo()]),
  });
}

export function llenar(formulario: FormularioCliente, cliente: Cliente | null): void {
  const correos = formulario.controls.listaCorreos;
  correos.clear();
  for (const correo of cliente?.correos.length ? cliente.correos : ['']) {
    correos.push(nuevoCorreo(correo));
  }
  formulario.reset({
    tipoDocumento: cliente?.tipoDocumento.codigo ?? RUC,
    numeroDocumento: cliente?.numeroDocumento ?? '',
    nombre: cliente?.nombre ?? '',
    direccion: cliente?.direccion ?? '',
    ubigeo: cliente?.ubigeo ?? '',
    telefono: cliente?.telefono ?? '',
    listaCorreos: correos.getRawValue(),
  });
  // El número se validó con el tipo anterior
  formulario.controls.numeroDocumento.updateValueAndValidity();
}

/** El PUT reemplaza todo: lo que el diálogo no muestra se envía como estaba. */
export function leer(
  formulario: FormularioCliente,
  previo: Pick<Cliente, 'nombreComercial'> | null,
): ClienteDatos {
  const v = formulario.getRawValue();
  return {
    tipoDocumento: v.tipoDocumento,
    numeroDocumento: normalizarDocumento(v.numeroDocumento),
    nombre: v.nombre.trim(),
    nombreComercial: previo?.nombreComercial ?? null,
    direccion: v.direccion.trim() || null,
    ubigeo: v.ubigeo || null,
    correos: v.listaCorreos.map((correo) => correo.trim()).filter(Boolean),
    telefono: v.telefono.trim() || null,
  };
}
