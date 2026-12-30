import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import type { Clientes_TiposDocumentoQuery } from '../../graphql/clientes.generated';

export type TipoDocumento = Clientes_TiposDocumentoQuery['tiposDocumentoIdentidad'][number];

/** Códigos del catálogo SUNAT 06 con reglas propias. */
export const DNI = '1';
export const RUC = '6';
/** No domiciliado: solo lo usa "Clientes varios". */
export const NO_DOMICILIADO = '0';
const SIN_SIGNOS = ['4', '7']; // carné de extranjería y pasaporte
const LARGO_MAXIMO = 15;
const PESOS_RUC = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];

/** Como lo guarda el servicio (R371): sin espacios y en mayúsculas. */
export const normalizarDocumento = (numero: string) => numero.replace(/\s/g, '').toUpperCase();

function rucValido(ruc: string): boolean {
  if (!/^(10|15|17|20)\d{9}$/.test(ruc)) return false;
  const suma = PESOS_RUC.reduce((total, peso, i) => total + peso * Number(ruc[i]), 0);
  return Number(ruc[10]) === (11 - (suma % 11)) % 10;
}

/** CLI-R2, con las reglas de `libs-go/peru`: evita el viaje, pero decide el servicio. */
export function errorDeDocumento(
  codigo: string,
  numero: string,
  tipos: readonly TipoDocumento[] = [],
): string | null {
  if (codigo === DNI) return /^\d{8}$/.test(numero) ? null : 'El DNI debe tener 8 dígitos.';
  if (codigo === RUC) {
    if (!/^\d{11}$/.test(numero)) return 'El RUC debe tener 11 dígitos.';
    return rucValido(numero) ? null : 'El RUC no es válido.';
  }
  const tipo = tipos.find((t) => t.codigo === codigo);
  const minimo = tipo?.longitudMin ?? 1;
  const maximo = tipo?.longitudMax ?? LARGO_MAXIMO;
  if (numero.length < minimo) return `Mínimo ${minimo} caracteres.`;
  if (numero.length > maximo) return `Máximo ${maximo} caracteres.`;
  if (tipo?.soloDigitos) return /^\d+$/.test(numero) ? null : 'Escribe solo dígitos.';
  if (SIN_SIGNOS.includes(codigo)) {
    return /^[A-Z\d]+$/.test(numero) ? null : 'Escribe solo letras y números.';
  }
  return /^[A-Z\d]([A-Z\d/.-]*[A-Z\d])?$/.test(numero)
    ? null
    : 'Escribe solo letras y números, con - / . en el interior.';
}

/** Valida el número según el `tipoDocumento` del mismo formulario. */
export function documentoValido(tipos: () => readonly TipoDocumento[]): ValidatorFn {
  return (control: AbstractControl<string>): ValidationErrors | null => {
    const numero = normalizarDocumento(control.value);
    if (!numero) return { required: true };
    const codigo = control.parent?.get('tipoDocumento')?.value as string | undefined;
    const error = codigo ? errorDeDocumento(codigo, numero, tipos()) : null;
    return error ? { documento: error } : null;
  };
}
