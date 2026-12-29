import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { sesionFalsa } from '../../pruebas/sesion-falsa';
import { Sesion } from '../sesion/sesion';
import { autorizacion } from './autorizacion';
import { atenderRechazo, ErrorApi, problemas } from './errores';
import { conVersion, idempotencia, nuevaClave } from './idempotencia';

let sesion: ReturnType<typeof sesionFalsa>;
let http: HttpClient;
let servidor: HttpTestingController;

beforeEach(() => {
  sesion = sesionFalsa();
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([problemas, idempotencia, autorizacion])),
      provideHttpClientTesting(),
      { provide: Sesion, useValue: sesion },
    ],
  });
  http = TestBed.inject(HttpClient);
  servidor = TestBed.inject(HttpTestingController);
});

const asentar = () => new Promise((listo) => setTimeout(listo));

async function pedir(metodo: string, url: string, opciones: object = {}) {
  const respuesta = firstValueFrom(http.request(metodo, url, opciones)).catch((e: unknown) => e);
  await asentar();
  return { respuesta, peticion: servidor.expectOne(url) };
}

it.each([
  ['/api/catalogo/v1/productos', true],
  ['/graphql', true],
  [`${location.origin}/api/x`, true],
  ['https://otro.test/api/x', false],
  ['//otro.test/api/x', false],
  ['/config.json', false],
  ['/apis', false],
  ['/graphql/../config.json', false],
])('el token viaja a %s: %s', async (url, viaja) => {
  const { peticion } = await pedir('GET', url);
  expect(peticion.request.headers.get('Authorization')).toBe(viaja ? 'Bearer t1' : null);
});

it('un 401 renueva y reintenta una vez, con la misma clave', async () => {
  const { respuesta, peticion } = await pedir('POST', '/api/x');
  const clave = peticion.request.headers.get('Idempotency-Key');
  sesion.tokenVigente.mockResolvedValue('t2');
  peticion.flush(null, { status: 401, statusText: '' });
  await asentar();
  const segunda = servidor.expectOne('/api/x');
  expect(segunda.request.headers.get('Authorization')).toBe('Bearer t2');
  expect(segunda.request.headers.get('Idempotency-Key')).toBe(clave);
  segunda.flush(null, { status: 401, statusText: '' });
  expect(((await respuesta) as ErrorApi).problema.status).toBe(401);
  expect(sesion.renovar).toHaveBeenCalledTimes(1);
});

it('sin token no sale ninguna petición', async () => {
  sesion.tokenVigente.mockResolvedValue(null);
  const error = await firstValueFrom(http.get('/api/x')).catch((e: unknown) => e);
  servidor.expectNone('/api/x');
  expect((error as ErrorApi).problema.title).toBe('No hay conexión con el servidor');
});

it('Idempotency-Key: solo en POST de /api, UUIDv7 y respeta la de la pantalla', async () => {
  const clave = nuevaClave();
  expect(clave).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  expect(Math.abs(parseInt(clave.replace('-', '').slice(0, 12), 16) - Date.now())).toBeLessThan(
    1000,
  );
  const de = async (metodo: string, url: string, headers = {}) =>
    (await pedir(metodo, url, { headers })).peticion.request.headers.get('Idempotency-Key');
  expect(await de('POST', '/api/a')).toHaveLength(36);
  expect(await de('POST', '/api/b', { 'Idempotency-Key': clave })).toBe(clave);
  expect(await de('PATCH', '/api/c', conVersion(3))).toBeNull();
  expect(await de('POST', '/graphql')).toBeNull();
  expect(conVersion(3)).toEqual({ 'If-Match': '"3"' });
});

async function rechazo(status: number, cuerpo: object | string | null): Promise<unknown> {
  const { respuesta, peticion } = await pedir('PATCH', '/api/x');
  peticion.flush(cuerpo, { status, statusText: '' });
  return respuesta;
}

it('422 reparte los errores en el formulario y devuelve los sueltos', async () => {
  const formulario = new FormGroup({ ruc: new FormControl('1') });
  const error = await rechazo(422, {
    title: 'Datos no válidos',
    errors: { ruc: ['Repetido.'], otro: ['Suelto.'] },
  });
  const { problema, sueltos } = atenderRechazo(error, { formulario });
  expect(problema.title).toBe('Datos no válidos');
  expect(sueltos).toEqual(['Suelto.']);
  expect(formulario.controls.ruc.invalid).toBe(true);
});

it('412 recarga el recurso; un 409 muestra el texto del servicio', async () => {
  const recargar = vi.fn();
  const version = atenderRechazo(await rechazo(412, { title: 'x' }), { recargar });
  expect(version.problema.title).toBe('Otro usuario modificó este registro');
  expect(recargar).toHaveBeenCalledTimes(1);

  const conflicto = atenderRechazo(await rechazo(409, { title: 'Caja cerrada' }), { recargar });
  expect(conflicto.problema.title).toBe('Caja cerrada');
  expect(recargar).toHaveBeenCalledTimes(1);
});

it('un 5xx, un HTML de proxy o un error propio no muestran su texto', async () => {
  for (const error of [
    await rechazo(500, { title: 'pq: relation does not exist' }),
    await rechazo(404, '<html>nginx</html>'),
    new TypeError('interno'),
  ]) {
    expect(atenderRechazo(error).problema.title).toBe('No se pudo completar la operación');
  }
});
