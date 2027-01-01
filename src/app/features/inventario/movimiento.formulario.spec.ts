import { ErrorApi } from '../../core/http/errores';
import { fechaEnLima, sumarDias } from '../../ui/fechas';
import {
  ajustar,
  ajustarGuia,
  crearFormulario,
  leerAjuste,
  leerMovimiento,
  leerTransferencia,
  LOTE_NUEVO,
  TipoRegistro,
  traducir,
} from './movimiento.formulario';

const PRODUCTO = { id: 'p', nombre: 'Tóner' };

function llenar(tipo: TipoRegistro, linea: object = {}) {
  const formulario = crearFormulario();
  formulario.patchValue({ tipo, establecimientoId: 'a', motivo: '  ' });
  ajustar(formulario);
  formulario.controls.lineas.controls[0]?.patchValue({
    productoId: PRODUCTO,
    productoUnidadId: 'u',
    cantidad: '5',
    ...linea,
  });
  return formulario;
}

it('un retiro no envía lote nuevo ni costo, y el lote automático va en null', () => {
  const formulario = llenar('RETIRO', { costoUnitario: '9' });
  formulario.patchValue({ motivoCodigo: 'MERMA' });
  expect(leerMovimiento(formulario)).toEqual({
    tipo: 'RETIRO',
    establecimientoId: 'a',
    motivoCodigo: 'MERMA',
    motivo: null,
    lineas: [{ productoId: 'p', productoUnidadId: 'u', cantidad: '5', loteId: null }],
  });
});

it('un ingreso lleva el lote nuevo y su costo', () => {
  const formulario = llenar('INGRESO_LIBRE', {
    loteId: LOTE_NUEVO,
    loteNuevo: { codigo: ' L-1 ', fechaVencimiento: '' },
    costoUnitario: '1.25',
  });
  expect(leerMovimiento(formulario).lineas[0]).toEqual({
    productoId: 'p',
    productoUnidadId: 'u',
    cantidad: '5',
    loteId: null,
    loteNuevo: { codigo: 'L-1', fechaVencimiento: null },
    costoUnitario: '1.25',
  });
});

it('un conteo envía lo contado, también cero', () => {
  const formulario = llenar('AJUSTE', { cantidad: '0', loteId: 'l' });
  formulario.patchValue({ motivoCodigo: 'CONTEO' });
  expect(leerAjuste(formulario, true)).toMatchObject({
    inicial: true,
    lineas: [{ productoId: 'p', productoUnidadId: 'u', loteId: 'l', cantidadContada: '0' }],
  });
});

it('"Otro" exige explicar el motivo; una transferencia no pide motivo, sino un destino distinto', () => {
  const formulario = llenar('RETIRO');
  const { motivo, motivoCodigo, destinoId } = formulario.controls;
  expect(destinoId.disabled).toBe(true);
  motivoCodigo.setValue('OTRO');
  motivo.updateValueAndValidity();
  expect(motivo.invalid).toBe(true);

  formulario.patchValue({ tipo: 'TRANSFERENCIA', destinoId: 'a' });
  motivoCodigo.setValue('');
  ajustar(formulario);
  expect(motivoCodigo.disabled).toBe(true);
  expect(motivo.valid).toBe(true);
  expect(destinoId.invalid).toBe(true);
  destinoId.setValue('b');
  expect(destinoId.valid).toBe(true);
  expect(leerTransferencia(formulario)).toMatchObject({
    origenId: 'a',
    destinoId: 'b',
    guia: { requerida: false },
  });
});

it('la guía pide el transportista o el vehículo y su conductor, según la modalidad', () => {
  const formulario = llenar('TRANSFERENCIA');
  formulario.patchValue({ destinoId: 'b' });
  const { guia } = formulario.controls;
  guia.controls.requerida.setValue(true);
  ajustarGuia(guia, true);
  expect(formulario.valid).toBe(false);
  const { datosTraslado } = guia.controls;
  datosTraslado.patchValue({
    pesoBrutoTotal: '12.5',
    vehiculo: { placa: 'abc-123' },
    conductor: {
      numeroDocumento: '12345678',
      nombres: 'Ana',
      apellidos: 'Díaz',
      licencia: 'Q12345678',
    },
  });
  expect(formulario.valid).toBe(true);
  const privada = leerTransferencia(formulario).guia;
  expect(privada).toMatchObject({
    datosTraslado: { modalidad: '02', vehiculo: { placa: 'ABC123' } },
  });
  expect(privada).not.toHaveProperty('datosTraslado.transportista');

  datosTraslado.patchValue({ modalidad: '01', fechaInicio: sumarDias(fechaEnLima(), -1) });
  ajustarGuia(guia, true);
  expect(datosTraslado.controls.conductor.disabled).toBe(true);
  expect(datosTraslado.controls.fechaInicio.invalid).toBe(true);
  datosTraslado.patchValue({
    fechaInicio: fechaEnLima(),
    transportista: { ruc: '20100070970', razonSocial: 'Transportes S.A.' },
  });
  expect(formulario.valid).toBe(true);
  expect(leerTransferencia(formulario).guia).not.toHaveProperty('datosTraslado.vehiculo');

  // Al pasar a otro tipo, la guía ya no cuenta
  formulario.patchValue({ tipo: 'RETIRO' });
  ajustar(formulario);
  expect(guia.controls.requerida.value).toBe(false);
  expect(datosTraslado.disabled).toBe(true);
});

it('los errores con otro nombre van al campo que se puede corregir', () => {
  const traducido = traducir(
    new ErrorApi({
      title: 'Revisa',
      status: 422,
      errors: {
        origenId: ['x'],
        'lineas[0].disponible': ['y'],
        'lineas[1].cantidadContada': ['z'],
        'lineas[1].loteId': ['w'],
      },
    }),
  ) as ErrorApi;
  expect(Object.keys(traducido.problema.errors ?? {})).toEqual([
    'establecimientoId',
    'lineas[0].cantidad',
    'lineas[1].cantidad',
    'lineas[1].loteId',
  ]);
  const ajeno = new Error('otro');
  expect(traducir(ajeno)).toBe(ajeno);
});
