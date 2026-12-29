import { ApolloClient, ApolloLink, InMemoryCache, Observable } from '@apollo/client';
import { print } from '@apollo/client/utilities';
import operaciones from '../../../operaciones/operaciones.json';
import { Shell_EmpresaActualDocument } from './shell.generated';

/** Si el cliente enviara otro documento, su hash no estaría en el router y toda pantalla fallaría. */
it('el documento que envía Apollo es el del manifiesto', async () => {
  let enviado = '';
  const cliente = new ApolloClient({
    cache: new InMemoryCache(),
    link: new ApolloLink((operacion) => {
      enviado = print(operacion.query);
      const empresaActual = { __typename: 'Empresa', id: '1', ruc: '20', razonSocial: 'A' };
      return new Observable((salida) => {
        salida.next({ data: { empresaActual } });
        salida.complete();
      });
    }),
  });
  await cliente.query({ query: Shell_EmpresaActualDocument });

  const huella = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(enviado));
  const hash = [...new Uint8Array(huella)].map((b) => b.toString(16).padStart(2, '0')).join('');
  expect((operaciones as Record<string, string>)[hash]).toBe(enviado);
});
