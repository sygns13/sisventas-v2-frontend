import { FormArray, FormControl, FormGroup, ValidatorFn, Validators } from '@angular/forms';
import type {
  AjusteDatos,
  DatosTraslado,
  MovimientoDatos,
  TransferenciaDatos,
} from '@api/inventario/modelo';
import { ErrorApi } from '../../core/http/errores';
import { fechaEnLima } from '../../ui/fechas';
import type { Opcion } from '../../ui/selector';
import { conTexto } from '../../ui/validadores';
import { errorDeDocumento, normalizarDocumento, RUC } from '../clientes/documento';

export type TipoRegistro = 'RETIRO' | 'INGRESO_LIBRE' | 'AJUSTE' | 'TRANSFERENCIA';

/** Valor de `loteId` para crear el lote en el ingreso. */
export const LOTE_NUEVO = 'nuevo';

const libre = (valor = '') => new FormControl(valor, { nonNullable: true });
const texto = (maximo: number, ...validadores: ValidatorFn[]) =>
  new FormControl('', {
    nonNullable: true,
    validators: [conTexto, Validators.maxLength(maximo), ...validadores],
  });

/** Como lo envía la API: sin guion ni espacios y en mayúsculas. */
const normalizarPlaca = (placa: string) => placa.replace(/[\s-]/g, '').toUpperCase();

export function crearLinea(producto: Opcion | null = null) {
  const linea = new FormGroup({
    productoId: new FormControl(producto, Validators.required),
    productoUnidadId: libre(),
    cantidad: new FormControl('', { nonNullable: true, validators: conTexto }),
    loteId: libre(),
    loteNuevo: new FormGroup({ codigo: texto(60), fechaVencimiento: libre() }),
    costoUnitario: libre(),
  });
  // Solo en un ingreso con lote nuevo
  linea.controls.loteNuevo.disable();
  return linea;
}
export type Linea = ReturnType<typeof crearLinea>;

function crearGuia() {
  return new FormGroup({
    requerida: new FormControl(false, { nonNullable: true }),
    datosTraslado: new FormGroup({
      fechaInicio: new FormControl(fechaEnLima(), {
        nonNullable: true,
        validators: [
          conTexto,
          ({ value }) =>
            value && (value as string) < fechaEnLima()
              ? { fecha: 'No puede ser anterior a hoy.' }
              : null,
        ],
      }),
      modalidad: new FormControl<DatosTraslado['modalidad']>('02', { nonNullable: true }),
      transportista: new FormGroup({
        ruc: new FormControl('', {
          nonNullable: true,
          validators: ({ value }) => {
            const error = errorDeDocumento(RUC, normalizarDocumento(value as string));
            return error ? { documento: error } : null;
          },
        }),
        razonSocial: texto(250),
      }),
      vehiculo: new FormGroup({
        placa: texto(20, ({ value }) =>
          /^[0-9A-Z]{6,8}$/.test(normalizarPlaca(value as string))
            ? null
            : { placa: 'Debe tener de 6 a 8 letras o números.' },
        ),
      }),
      conductor: new FormGroup({
        tipoDocumento: libre('1'),
        numeroDocumento: new FormControl('', {
          nonNullable: true,
          validators: (control) => {
            const tipo = control.parent?.get('tipoDocumento')?.value as string | undefined;
            const error = errorDeDocumento(
              tipo ?? '1',
              normalizarDocumento(control.value as string),
            );
            return error ? { documento: error } : null;
          },
        }),
        nombres: texto(250),
        apellidos: texto(250),
        licencia: texto(20),
      }),
      pesoBrutoTotal: new FormControl('', { nonNullable: true, validators: conTexto }),
      unidadPeso: new FormControl<DatosTraslado['unidadPeso']>('KGM', { nonNullable: true }),
    }),
  });
}
export type Guia = ReturnType<typeof crearGuia>;

/** Los nombres son los de la API: un 422 llega a su campo ("lineas[0].loteId"); los que cambian, en `traducir`. */
export function crearFormulario() {
  const formulario = new FormGroup({
    tipo: new FormControl<TipoRegistro>('RETIRO', { nonNullable: true }),
    establecimientoId: new FormControl('', { nonNullable: true, validators: Validators.required }),
    destinoId: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        (control) =>
          control.value && control.value === control.parent?.get('establecimientoId')?.value
            ? { destino: 'Debe ser distinto del origen.' }
            : null,
      ],
    }),
    motivoCodigo: new FormControl('', { nonNullable: true, validators: Validators.required }),
    motivo: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.maxLength(300),
        (control) =>
          control.parent?.get('motivoCodigo')?.value === 'OTRO' ? conTexto(control) : null,
      ],
    }),
    lineas: new FormArray<Linea>([crearLinea()]),
    guia: crearGuia(),
  });
  ajustar(formulario);
  return formulario;
}
export type FormularioMovimiento = ReturnType<typeof crearFormulario>;

const habilitar = (control: FormControl | FormGroup, si: boolean) => {
  if (si) control.enable();
  else control.disable();
};

/** Habilita solo lo que usa el tipo elegido: lo deshabilitado no se valida ni se envía. */
export function ajustar({ controls }: FormularioMovimiento): void {
  const esTransferencia = controls.tipo.value === 'TRANSFERENCIA';
  habilitar(controls.destinoId, esTransferencia);
  habilitar(controls.motivoCodigo, !esTransferencia);
  controls.motivo.updateValueAndValidity();
  ajustarGuia(controls.guia, esTransferencia);
}

export function ajustarGuia({ controls }: Guia, admite: boolean): void {
  const { requerida, datosTraslado } = controls;
  if (!admite) requerida.setValue(false);
  const pedida = requerida.value;
  const publico = datosTraslado.controls.modalidad.value === '01';
  habilitar(datosTraslado, pedida);
  habilitar(datosTraslado.controls.transportista, pedida && publico);
  habilitar(datosTraslado.controls.vehiculo, pedida && !publico);
  habilitar(datosTraslado.controls.conductor, pedida && !publico);
}

const opcional = (valor: string) => valor.trim() || null;

export function leerMovimiento({ controls }: FormularioMovimiento): MovimientoDatos {
  const esIngreso = controls.tipo.value === 'INGRESO_LIBRE';
  return {
    tipo: esIngreso ? 'INGRESO_LIBRE' : 'RETIRO',
    establecimientoId: controls.establecimientoId.value,
    motivoCodigo: controls.motivoCodigo.value as MovimientoDatos['motivoCodigo'],
    motivo: opcional(controls.motivo.value),
    lineas: controls.lineas.getRawValue().map((l) => {
      const esNuevo = esIngreso && l.loteId === LOTE_NUEVO;
      return {
        productoId: l.productoId?.id ?? '',
        productoUnidadId: l.productoUnidadId,
        cantidad: l.cantidad,
        loteId: esNuevo ? null : opcional(l.loteId),
        ...(esNuevo && {
          loteNuevo: {
            codigo: l.loteNuevo.codigo.trim(),
            fechaVencimiento: opcional(l.loteNuevo.fechaVencimiento),
          },
        }),
        ...(esIngreso && l.costoUnitario && { costoUnitario: l.costoUnitario }),
      };
    }),
  };
}

export function leerAjuste({ controls }: FormularioMovimiento, inicial: boolean): AjusteDatos {
  return {
    establecimientoId: controls.establecimientoId.value,
    inicial,
    motivoCodigo: controls.motivoCodigo.value as AjusteDatos['motivoCodigo'],
    motivo: opcional(controls.motivo.value),
    lineas: controls.lineas.getRawValue().map((l) => ({
      productoId: l.productoId?.id ?? '',
      productoUnidadId: l.productoUnidadId,
      loteId: opcional(l.loteId),
      cantidadContada: l.cantidad,
    })),
  };
}

export function leerTransferencia({ controls }: FormularioMovimiento): TransferenciaDatos {
  const { requerida, datosTraslado } = controls.guia.getRawValue();
  const { transportista, vehiculo, conductor, ...comunes } = datosTraslado;
  const publico = comunes.modalidad === '01';
  return {
    origenId: controls.establecimientoId.value,
    destinoId: controls.destinoId.value,
    motivo: opcional(controls.motivo.value),
    lineas: controls.lineas.getRawValue().map((l) => ({
      productoId: l.productoId?.id ?? '',
      productoUnidadId: l.productoUnidadId,
      cantidad: l.cantidad,
      loteId: opcional(l.loteId),
    })),
    guia: requerida
      ? {
          requerida,
          datosTraslado: {
            ...comunes,
            ...(publico
              ? {
                  transportista: {
                    ruc: normalizarDocumento(transportista.ruc),
                    razonSocial: transportista.razonSocial.trim(),
                  },
                }
              : {
                  vehiculo: { placa: normalizarPlaca(vehiculo.placa) },
                  conductor: {
                    tipoDocumento: conductor.tipoDocumento,
                    numeroDocumento: normalizarDocumento(conductor.numeroDocumento),
                    nombres: conductor.nombres.trim(),
                    apellidos: conductor.apellidos.trim(),
                    licencia: conductor.licencia.trim(),
                  },
                }),
          },
        }
      : { requerida },
  };
}

/** Los errores que la API nombra distinto que el formulario van al campo que el usuario puede corregir. */
export function traducir(error: unknown): unknown {
  if (!(error instanceof ErrorApi) || !error.problema.errors) return error;
  const errors = Object.fromEntries(
    Object.entries(error.problema.errors).map(([campo, mensajes]) => [
      campo
        .replace(/^origenId$/, 'establecimientoId')
        .replace(/\.(disponible|cantidadContada)$/, '.cantidad'),
      mensajes,
    ]),
  );
  return new ErrorApi({ ...error.problema, errors });
}
