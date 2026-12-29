import { AlmacenFlujo } from './almacen-flujo';

const FLUJO = { authStateControl: 's', authNonce: 'n', codeVerifier: 'v' };

beforeEach(() => {
  sessionStorage.clear();
});

it('los tokens nunca salen de la memoria; el flujo sobrevive a la recarga y se borra al volver', () => {
  const almacen = new AlmacenFlujo();
  almacen.write('c', JSON.stringify({ ...FLUJO, authzData: 'TOKEN' }));
  expect(JSON.stringify([sessionStorage, localStorage])).not.toContain('TOKEN');
  expect(almacen.read('c')).toContain('TOKEN');

  // Página nueva, de vuelta de Keycloak
  const despues = new AlmacenFlujo();
  expect(JSON.parse(despues.read('c') ?? '')).toEqual(FLUJO);
  despues.write('c', JSON.stringify({ ...FLUJO, authzData: 'TOKEN' }));
  despues.terminar();
  expect(sessionStorage.length).toBe(0);
  const renovado = JSON.parse(despues.read('c') ?? '') as object;
  expect(renovado).toMatchObject({ authzData: 'TOKEN' });
  despues.write('c', JSON.stringify({ ...renovado, authStateControl: 'otro' })); // al renovar
  expect(sessionStorage.length).toBe(0);
  expect(new AlmacenFlujo().read('c')).toBeNull();
});

it('remove y clear olvidan todo', () => {
  const almacen = new AlmacenFlujo();
  almacen.write('c', JSON.stringify(FLUJO));
  almacen.remove('c');
  expect(almacen.read('c')).toBeNull();
  almacen.write('c', JSON.stringify(FLUJO));
  almacen.clear();
  expect(almacen.read('c')).toBeNull();
});
