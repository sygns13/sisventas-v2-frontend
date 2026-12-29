import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ApolloClient, ApolloLink, gql, InMemoryCache, Observable } from '@apollo/client';
import { Apollo, provideApollo } from 'apollo-angular';
import { firstValueFrom, Subscription } from 'rxjs';
import operaciones from '../../../../operaciones/operaciones.json';
import { Shell_ContextoDocument } from '../../graphql/shell.generated';
import { contextoFalso, sesionFalsa } from '../../pruebas/sesion-falsa';
import { Navegador } from '../navegador';
import { Sesion } from '../sesion/sesion';
import { opcionesApollo } from './apollo';
import { enlacePersistidas } from './persistidas';
import { Suscripciones, WEBSOCKET } from './suscripciones';

const navegador = { recargarPorVersion: vi.fn() };

/** Router de mentira: acepta la conexión y guarda lo que recibe. */
class SocketFalso {
  static abiertos: SocketFalso[] = [];
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;
  readyState = 1;
  onopen?: () => void;
  onclose?: (evento: { code: number; reason: string; wasClean: boolean }) => void;
  onmessage?: (evento: { data: string }) => void;
  onerror?: () => void;
  readonly recibidos: { type: string; id?: string; payload?: Record<string, unknown> }[] = [];
  constructor(
    readonly url: string,
    readonly protocolo: string,
  ) {
    SocketFalso.abiertos.push(this);
    setTimeout(() => this.onopen?.());
  }
  send(texto: string): void {
    const mensaje = JSON.parse(texto) as (typeof this.recibidos)[number];
    this.recibidos.push(mensaje);
    if (mensaje.type === 'connection_init') this.enviar({ type: 'connection_ack' });
  }
  enviar(mensaje: object): void {
    this.onmessage?.({ data: JSON.stringify(mensaje) });
  }
  close(code = 1000, reason = ''): void {
    this.onclose?.({ code, reason, wasClean: true });
  }
}

const VENTA_CAMBIO = gql`
  subscription Venta_Cambio {
    ventaCambio {
      id
    }
  }
`;

const suscrita = (n: number) =>
  vi.waitFor(() => {
    const socket = SocketFalso.abiertos[n];
    const pedido = socket?.recibidos.find(({ type }) => type === 'subscribe');
    if (!socket || !pedido) throw new Error(`socket ${n} sin suscripción`);
    return { socket, id: pedido.id, pedido, inicio: socket.recibidos[0] };
  });

let sesion: ReturnType<typeof sesionFalsa>;

beforeEach(() => {
  SocketFalso.abiertos = [];
  navegador.recargarPorVersion.mockReset();
  sesion = sesionFalsa();
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideApollo(opcionesApollo),
      { provide: Navegador, useValue: navegador },
      { provide: Sesion, useValue: sesion },
      { provide: WEBSOCKET, useValue: SocketFalso },
    ],
  });
});

/** Cliente con el enlace de producción y una respuesta fija; devuelve lo que saldría por la red. */
function clientePorHash(respuesta: ApolloLink.Result) {
  const enviados: ApolloLink.Operation[] = [];
  const cliente = TestBed.runInInjectionContext(
    () =>
      new ApolloClient({
        cache: new InMemoryCache(),
        link: enlacePersistidas(true).concat(
          new ApolloLink((operacion) => {
            enviados.push(operacion);
            return new Observable((salida) => {
              salida.next(respuesta);
              salida.complete();
            });
          }),
        ),
      }),
  );
  return { cliente, enviados };
}

it('envía solo un hash que está en el manifiesto', async () => {
  const { cliente, enviados } = clientePorHash({ data: { ...contextoFalso() } });
  await cliente.query({ query: Shell_ContextoDocument });
  const { sha256Hash } = enviados[0]?.extensions['persistedQuery'] as { sha256Hash: string };
  expect((operaciones as Record<string, string>)[sha256Hash]).toContain('query Shell_Contexto');
  expect(enviados[0]?.getContext()).toMatchObject({ includeQuery: false, includeExtensions: true });
  expect(navegador.recargarPorVersion).not.toHaveBeenCalled();
});

it('PERSISTED_QUERY_NOT_FOUND: la versión del SPA ya no es la del router', async () => {
  const { cliente } = clientePorHash({
    errors: [{ message: 'x', extensions: { code: 'PERSISTED_QUERY_NOT_FOUND' } }],
  });
  await expect(cliente.query({ query: Shell_ContextoDocument })).rejects.toThrow();
  expect(navegador.recargarPorVersion).toHaveBeenCalledTimes(1);
});

it('PERSISTED_QUERY_NOT_FOUND en una suscripción también recarga', async () => {
  const cliente = TestBed.runInInjectionContext(
    () =>
      new ApolloClient({
        cache: new InMemoryCache(),
        link: enlacePersistidas(true).concat(TestBed.inject(Suscripciones).enlace),
      }),
  );
  const alFallar = vi.fn();
  const suscripcion = cliente
    .subscribe({ query: VENTA_CAMBIO })
    .subscribe({ next: alFallar, error: alFallar });
  const { socket, id, pedido } = await suscrita(0);
  expect(pedido.payload).toMatchObject({
    query: '',
    extensions: { persistedQuery: { version: 1 } },
  });
  const error = { message: 'x', extensions: { code: 'PERSISTED_QUERY_NOT_FOUND' } };
  socket.enviar({ type: 'error', id, payload: [error] });
  await vi.waitFor(() => {
    expect(alFallar).toHaveBeenCalled();
  });
  expect(navegador.recargarPorVersion).toHaveBeenCalledTimes(1);
  suscripcion.unsubscribe();
});

it('las consultas van por HTTP a /graphql', async () => {
  const resultado = firstValueFrom(TestBed.inject(Apollo).query({ query: Shell_ContextoDocument }));
  await new Promise((listo) => setTimeout(listo));
  TestBed.inject(HttpTestingController)
    .expectOne({ url: '/graphql', method: 'POST' })
    .flush({ data: contextoFalso() });
  expect((await resultado).data?.empresaActual.ruc).toBe('20600000001');
  expect(SocketFalso.abiertos).toEqual([]);
});

it('una suscripción usa el token vigente y, tras el 4403, reconecta con el nuevo cuando hay actividad', async () => {
  vi.spyOn(Math, 'random').mockReturnValue(0);
  const recibidos: unknown[] = [];
  const reconexiones = vi.fn();
  const suscripcion = new Subscription();
  suscripcion.add(TestBed.inject(Suscripciones).reconectado.subscribe(reconexiones));
  suscripcion.add(
    TestBed.inject(Apollo)
      .subscribe<{ ventaCambio: { id: string } }>({
        query: VENTA_CAMBIO,
      })
      .subscribe(({ data }) => recibidos.push(data?.ventaCambio.id)),
  );

  const evento = (id: string) => ({
    data: { ventaCambio: { __typename: 'Venta', id } },
  });

  const primera = await suscrita(0);
  expect(primera.socket.url).toBe(`${location.origin.replace('http', 'ws')}/graphql/ws`);
  expect(primera.inicio?.payload).toEqual({ Authorization: 'Bearer t1' });
  primera.socket.enviar({ type: 'next', id: primera.id, payload: evento('v1') });
  await vi.waitFor(() => {
    expect(recibidos).toEqual(['v1']);
  });
  expect(reconexiones).not.toHaveBeenCalled();

  sesion.tokenVigente.mockResolvedValue('t2');
  let volver: () => void = () => undefined;
  sesion.esperarActividad.mockReturnValue(new Promise((listo) => (volver = listo)));
  primera.socket.close(4403, 'token vencido');
  await vi.waitFor(() => {
    expect(sesion.esperarActividad).toHaveBeenCalled();
  });
  expect(SocketFalso.abiertos).toHaveLength(1); // sin el usuario no reconecta ni renueva
  expect(sesion.tokenVigente).toHaveBeenCalledTimes(1);
  volver();
  const segunda = await suscrita(1);
  expect(segunda.inicio?.payload).toEqual({ Authorization: 'Bearer t2' });
  expect(reconexiones).toHaveBeenCalledTimes(1);
  segunda.socket.enviar({ type: 'next', id: segunda.id, payload: evento('v2') });
  await vi.waitFor(() => {
    expect(recibidos).toEqual(['v1', 'v2']);
  });
  suscripcion.unsubscribe();
});
