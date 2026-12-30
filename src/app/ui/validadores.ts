import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/** Documentos y correlativos: solo dígitos, con sus ceros a la izquierda. Vacío es válido (usar Validators.required). */
export function soloDigitos(minimo: number, maximo = minimo): ValidatorFn {
  const formato = new RegExp(`^\\d{${minimo},${maximo}}$`);
  const largo = minimo === maximo ? `${minimo}` : `entre ${minimo} y ${maximo}`;
  return (control: AbstractControl<string | null>): ValidationErrors | null =>
    !control.value || formato.test(control.value)
      ? null
      : { digitos: `Debe tener ${largo} dígitos, sin letras ni espacios.` };
}

/** Obligatorio: solo espacios no cuenta como dato. */
export const conTexto: ValidatorFn = ({ value }: AbstractControl<string | null>) =>
  value?.trim() ? null : { required: true };

const MENSAJES: Record<string, string> = {
  required: 'Este dato es obligatorio.',
  email: 'El correo no es válido.',
  pattern: 'El formato no es válido.',
};

/** Texto de los errores de un control. Los validadores propios y los del servidor ya traen su mensaje. */
export function mensajesDeError(errores: ValidationErrors | null): string[] {
  return Object.entries(errores ?? {}).flatMap(([clave, detalle]: [string, unknown]) => {
    if (typeof detalle === 'string') return [detalle];
    if (Array.isArray(detalle)) return detalle.map(String);
    const largo = (detalle as { requiredLength?: number } | null)?.requiredLength;
    if (clave === 'maxlength' && largo) return [`Máximo ${largo} caracteres.`];
    if (clave === 'minlength' && largo) return [`Mínimo ${largo} caracteres.`];
    return [MENSAJES[clave] ?? 'El valor no es válido.'];
  });
}
