import { firstValueFrom, NEVER, of, throwError } from 'rxjs';
import { Comando, Intento } from './comando';
import { nombreDeArchivo } from './descargas';
import { ErrorApi } from './errores';

const claves = async (estados: readonly (number | null)[], cuerpos = estados.map(() => 'a')) => {
  const intento = new Intento();
  const usadas: string[] = [];
  for (const [i, estado] of estados.entries()) {
    await intento
      .enviar(cuerpos[i], (_, { headers }) => {
        usadas.push(headers['Idempotency-Key'] ?? '');
        return estado ? throwError(() => new ErrorApi({ status: estado })) : of('listo');
      })
      .catch(() => undefined);
  }
  return new Set(usadas).size;
};

it.each([
  ['un 5xx o un 409 repite la clave', [503, 409, null], undefined, 1],
  ['un 422 ya fue respondido: otra clave', [422, null], undefined, 2],
  ['tras terminar bien, otra clave', [null, null], undefined, 2],
  ['con otros datos, otra clave', [503, null], ['a', 'b'], 2],
])('Intento: %s', async (_, estados, cuerpos, distintas) => {
  expect(await claves(estados, cuerpos)).toBe(distintas);
});

it('Comando: uno a la vez', async () => {
  const comando = new Comando();
  void comando.ejecutar(() => firstValueFrom(NEVER));
  expect(comando.ocupado()).toBe(true);
  const segundo = vi.fn();
  expect(await comando.ejecutar(segundo)).toBe(false);
  expect(segundo).not.toHaveBeenCalled();
});

it.each([
  [`attachment; filename="a.csv"; filename*=UTF-8''lista%20ni%C3%B1o.csv`, 'lista niño.csv'],
  ['attachment; filename="a.csv"', 'a.csv'],
  [`attachment; filename*=UTF-8''%E0%A4%A`, 'x.csv'],
  [null, 'x.csv'],
])('nombre del archivo en %s', (cabecera, nombre) => {
  expect(nombreDeArchivo(cabecera, 'x.csv')).toBe(nombre);
});
