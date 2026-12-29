import { FormArray, FormControl, FormGroup, Validators } from '@angular/forms';
import { aplicarProblema } from './problema';
import { mensajesDeError, soloDigitos } from './validadores';

it('aplicarProblema enlaza los errores, también los anidados, y devuelve los sueltos', () => {
  const factor = new FormControl('1');
  const formulario = new FormGroup({
    ruc: new FormControl('20600000001'),
    unidades: new FormArray([new FormGroup({ factor })]),
  });
  const sueltos = aplicarProblema(formulario, {
    status: 422,
    errors: { ruc: ['Repetido.'], 'unidades[0].factor': ['Debe ser mayor.'], otro: ['Suelto.'] },
  });
  expect(sueltos).toEqual(['Suelto.']);
  expect(mensajesDeError(formulario.controls.ruc.errors)).toEqual(['Repetido.']);
  expect(mensajesDeError(factor.errors)).toEqual(['Debe ser mayor.']);
  expect(factor.touched).toBe(true);
  factor.setValue('2');
  expect(factor.valid).toBe(true);
  expect(aplicarProblema(formulario, {})).toEqual([]);
});

it('mensajesDeError cubre los validadores de Angular', () => {
  const de = (valor: string, ...validadores: Parameters<typeof Validators.compose>[0] & object) =>
    mensajesDeError(
      new FormControl(
        valor,
        validadores.filter((v) => v != null),
      ).errors,
    );
  expect(de('', Validators.required)).toEqual(['Este dato es obligatorio.']);
  expect(de('abc', Validators.maxLength(2))).toEqual(['Máximo 2 caracteres.']);
  expect(de('a', Validators.minLength(2))).toEqual(['Mínimo 2 caracteres.']);
  expect(de('a', Validators.min(2))).toEqual([]);
  expect(mensajesDeError({ desconocido: true })).toEqual(['El valor no es válido.']);
  expect(mensajesDeError(null)).toEqual([]);
});

it('soloDigitos conserva los ceros y rechaza letras (N2)', () => {
  const error = (valor: string) => soloDigitos(8)(new FormControl(valor));
  expect(error('01234567')).toBeNull();
  expect(error('')).toBeNull();
  expect(error('1234567a')).toEqual({ digitos: 'Debe tener 8 dígitos, sin letras ni espacios.' });
  expect(soloDigitos(1, 8)(new FormControl('12a'))?.['digitos']).toContain('entre 1 y 8');
});
