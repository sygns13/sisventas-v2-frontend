import { FormArray, FormControl, FormGroup, Validators } from '@angular/forms';
import type { Producto, ProductoCambio, ProductoUnidadDatos } from '@api/catalogo/modelo';
import type { Producto_DetalleQuery } from '../../graphql/producto.generated';
import type { Opcion } from '../../ui/selector';
import { conTexto } from '../../ui/validadores';

export type Detalle = NonNullable<Producto_DetalleQuery['producto']>;

const texto = (valor = '') => new FormControl(valor, { nonNullable: true });
const obligatorio = (maximo?: number) =>
  new FormControl('', {
    nonNullable: true,
    validators: [conTexto, ...(maximo ? [Validators.maxLength(maximo)] : [])],
  });
const opcion = (valor: Opcion | null = null) => new FormControl<Opcion | null>(valor);
const requerida = (valor: Opcion | null = null) =>
  new FormControl<Opcion | null>(valor, Validators.required);

/** Una unidad de venta y su precio en la lista predeterminada. */
export function filaUnidad(unidad?: Detalle['unidades'][number]) {
  const esBase = unidad?.esBase ?? false;
  const fila = new FormGroup({
    /** Id de la unidad del producto; vacío hasta que se guarda. */
    id: texto(unidad?.id),
    unidadMedidaId: requerida(unidad?.unidadMedida ?? null),
    factor: new FormControl(unidad?.factor ?? '', { nonNullable: true, validators: conTexto }),
    esBase: new FormControl(esBase, { nonNullable: true }),
    codigoBarras: new FormControl(unidad?.codigoBarras ?? '', {
      nonNullable: true,
      validators: Validators.maxLength(50),
    }),
    valor: texto(),
  });
  if (esBase) fila.controls.factor.disable();
  return fila;
}
export type FilaUnidad = ReturnType<typeof filaUnidad>;

/** Los nombres son los de la API: un 422 llega a su campo. */
export function crearFormulario() {
  const formulario = new FormGroup({
    codigo: obligatorio(200),
    nombre: obligatorio(150),
    descripcion: new FormControl('', {
      nonNullable: true,
      validators: Validators.maxLength(500),
    }),
    categoriaId: requerida(),
    marcaId: opcion(),
    presentacionId: opcion(),
    afectacionIgv: texto('10'),
    codigoTasa: texto(),
    icbper: new FormControl(false, { nonNullable: true }),
    isc: new FormGroup({
      sistema: texto(),
      tasa: obligatorio(),
      monto: obligatorio(),
      precioSugerido: obligatorio(),
    }),
    codigoProductoSunat: texto(),
    controlaLotes: new FormControl(false, { nonNullable: true }),
    stockMinimo: texto(),
    ubicacion: new FormControl('', { nonNullable: true, validators: Validators.maxLength(100) }),
    unidades: new FormArray<FilaUnidad>([filaUnidad()]),
  });
  elegirBase(formulario, 0);
  ajustarImpuestos(formulario);
  return formulario;
}
export type FormularioProducto = ReturnType<typeof crearFormulario>;

/** Una sola unidad base, con factor 1 (CAT-R3). */
export function elegirBase(formulario: FormularioProducto, indice: number): void {
  formulario.controls.unidades.controls.forEach(({ controls }, i) => {
    controls.esBase.setValue(i === indice);
    if (i === indice) {
      controls.factor.setValue('1');
      controls.factor.disable();
    } else {
      controls.factor.enable();
    }
  });
}

/** Solo un producto gravado (10 a 17) lleva tasa propia (R341). */
export const esGravado = (afectacion: string) => /^1[0-7]$/.test(afectacion);

/** Habilita lo que piden la afectación y el sistema de ISC (H-CAT-04); lo deshabilitado no se envía. */
export function ajustarImpuestos({ controls }: FormularioProducto): void {
  const { sistema, tasa, monto, precioSugerido } = controls.isc.controls;
  for (const [control, aplica] of [
    [controls.codigoTasa, esGravado(controls.afectacionIgv.value)],
    [tasa, ['01', '03'].includes(sistema.value)],
    [monto, sistema.value === '02'],
    [precioSugerido, sistema.value === '03'],
  ] as const) {
    if (aplica) control.enable();
    else control.disable();
  }
}

export function llenar(formulario: FormularioProducto, p: Detalle): void {
  const { unidades } = formulario.controls;
  unidades.clear();
  for (const unidad of [...p.unidades].sort((a, b) => Number(b.esBase) - Number(a.esBase))) {
    unidades.push(filaUnidad(unidad));
  }
  formulario.patchValue({
    codigo: p.codigo,
    nombre: p.nombre,
    descripcion: p.descripcion ?? '',
    categoriaId: p.categoria,
    marcaId: p.marca,
    presentacionId: p.presentacion,
    afectacionIgv: p.afectacionIgv.codigo,
    codigoTasa: p.codigoTasa ?? '',
    icbper: p.icbper,
    isc: {
      sistema: p.isc?.sistema ?? '',
      tasa: p.isc?.tasa ?? '',
      monto: p.isc?.monto ?? '',
      precioSugerido: p.isc?.precioSugerido ?? '',
    },
    codigoProductoSunat: p.codigoProductoSunat ?? '',
    controlaLotes: p.controlaLotes,
    stockMinimo: p.stockMinimo ?? '',
    ubicacion: p.ubicacion ?? '',
  });
  ajustarImpuestos(formulario);
  formulario.markAsPristine();
  formulario.markAsUntouched();
}

export function leerDatos(formulario: FormularioProducto): ProductoCambio {
  const v = formulario.getRawValue();
  const { sistema, tasa, monto, precioSugerido } = v.isc;
  return {
    codigo: v.codigo.trim(),
    nombre: v.nombre.trim(),
    descripcion: v.descripcion.trim() || null,
    categoriaId: v.categoriaId?.id ?? '',
    marcaId: v.marcaId?.id ?? null,
    presentacionId: v.presentacionId?.id ?? null,
    afectacionIgv: v.afectacionIgv,
    codigoTasa: (esGravado(v.afectacionIgv) && v.codigoTasa) || null,
    icbper: v.icbper,
    isc:
      sistema === '02'
        ? { sistema, monto }
        : sistema === '03'
          ? { sistema, tasa, precioSugerido }
          : sistema === '01'
            ? { sistema, tasa }
            : null,
    codigoProductoSunat: v.codigoProductoSunat.trim() || null,
    controlaLotes: v.controlaLotes,
    stockMinimo: v.stockMinimo || null,
    ubicacion: v.ubicacion.trim() || null,
  };
}

export function leerUnidades(formulario: FormularioProducto): ProductoUnidadDatos[] {
  return formulario.controls.unidades.getRawValue().map((u) => ({
    unidadMedidaId: u.unidadMedidaId?.id ?? '',
    factor: u.factor,
    esBase: u.esBase,
    codigoBarras: u.codigoBarras.trim() || null,
  }));
}

/** Tras guardar, cada fila recibe el id de su unidad: hace falta para su precio. */
export function anotarIds(formulario: FormularioProducto, { unidades }: Producto): void {
  for (const { controls } of formulario.controls.unidades.controls) {
    const guardada = unidades.find((u) => u.unidadMedidaId === controls.unidadMedidaId.value?.id);
    controls.id.setValue(guardada?.id ?? '');
  }
}
