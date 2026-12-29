import { Location } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideLocationMocks } from '@angular/common/testing';
import { TestBed } from '@angular/core/testing';
import { OidcSecurityService } from 'angular-auth-oidc-client';
import { NEVER, of, Subject, throwError, timeout } from 'rxjs';
import { carga, token } from '../../pruebas/sesion-falsa';
import { CONFIGURACION } from '../config/configuracion';
import { Navegador } from '../navegador';
import { Sesion } from './sesion';

const EMISOR = 'https://auth.ejemplo.test/realms/sisventas';
const VUELTA = '/?state=s&code=c';

class CanalFalso {
  static ultimo: CanalFalso;
  onmessage: ((evento: { data: unknown }) => void) | null = null;
  readonly enviados: unknown[] = [];
  constructor() {
    CanalFalso.ultimo = this;
  }
  postMessage(mensaje: unknown): void {
    this.enviados.push(mensaje);
  }
  close(): void {
    this.onmessage = null;
  }
}

const oidc = {
  checkAuth: vi.fn(),
  preloadAuthWellKnownDocument: vi.fn(),
  authorize: vi.fn(),
  forceRefreshSession: vi.fn(),
  logoffAndRevokeTokens: vi.fn(),
  logoff: vi.fn(),
};
const navegador = { ir: vi.fn<(url: string) => void>(), recargar: vi.fn() };

const conToken = (empresas: Record<string, string[]>, extra: object = {}) =>
  of({ isAuthenticated: true, accessToken: token(carga(empresas, extra)) });

/** Deja correr las promesas pendientes. */
const asentar = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetAllMocks();
  vi.stubGlobal('BroadcastChannel', CanalFalso);
  sessionStorage.clear();
  oidc.preloadAuthWellKnownDocument.mockReturnValue(of({}));
  oidc.authorize.mockImplementation(
    (_id: unknown, { urlHandler }: { urlHandler: (url: string) => void }) => {
      urlHandler(`${EMISOR}/auth?scope=openid&state=s`);
    },
  );
  oidc.checkAuth.mockReturnValue(conToken({ e1: ['vendedor'] }));
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideLocationMocks(),
      { provide: OidcSecurityService, useValue: oidc },
      { provide: Navegador, useValue: navegador },
      { provide: CONFIGURACION, useValue: { idpEmisor: EMISOR, idpClienteId: 'spa' } },
    ],
  });
});

afterEach(() => {
  TestBed.resetTestingModule();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function abrir(url: string): Sesion {
  TestBed.inject(Location).go(url);
  return TestBed.inject(Sesion);
}

async function empresas(...ids: string[]): Promise<void> {
  await asentar();
  const peticion = TestBed.inject(HttpTestingController).expectOne(
    `${EMISOR}/account/organizations`,
  );
  expect(peticion.request.headers.get('Authorization')).toMatch(/^Bearer /);
  peticion.flush(ids.map((id) => ({ alias: id, name: `Empresa ${id}` })));
  await asentar();
}

async function activa(): Promise<Sesion> {
  const sesion = abrir(VUELTA);
  await sesion.iniciar();
  await empresas('e1');
  return sesion;
}

const destino = () => new URL(navegador.ir.mock.lastCall?.[0] ?? '');

it('sin sesión guarda la ruta pedida, va a Keycloak y al volver la recupera', async () => {
  void abrir('/ventas/8?x=1').iniciar();
  await asentar();
  expect(destino().searchParams.get('scope')).toBe('openid');
  expect(destino().searchParams.has('prompt')).toBe(false);

  TestBed.inject(Location).go(VUELTA);
  const sesion = TestBed.inject(Sesion);
  await sesion.iniciar();
  expect(TestBed.inject(Location).path()).toBe('/ventas/8?x=1');
  expect(sesion.estado()).toBe('activa');
  expect(sesion.empresaId()).toBe('e1');
  await empresas('e1');
  expect(sessionStorage.length).toBe(0);
});

it('un state desconocido ingresa de nuevo; si se repite, es un error y no un bucle', async () => {
  oidc.checkAuth.mockReturnValue(throwError(() => new Error('state')));
  const sesion = abrir(VUELTA);
  void sesion.iniciar();
  await asentar();
  expect(navegador.ir).toHaveBeenCalledTimes(1);
  await expect(sesion.iniciar()).rejects.toThrow('rechazó la respuesta');
  expect(navegador.ir).toHaveBeenCalledTimes(1);
});

it('/sesion-expirada no vuelve a ingresar sola', async () => {
  await abrir('/sesion-expirada').iniciar();
  expect(navegador.ir).not.toHaveBeenCalled();
});

it('con varias empresas pide elegir y solicita el token de la elegida sin contraseña', async () => {
  oidc.checkAuth.mockReturnValue(conToken({}));
  const sesion = abrir(VUELTA);
  const inicio = sesion.iniciar();
  await empresas('e1', 'e2');
  await inicio;
  expect(sesion.estado()).toBe('elegir-empresa');
  expect(sesion.empresas()?.map(({ nombre }) => nombre)).toEqual(['Empresa e1', 'Empresa e2']);

  void sesion.elegirEmpresa('e2');
  await asentar();
  expect(destino().searchParams.get('prompt')).toBe('none');
  expect(destino().searchParams.getAll('scope')).toEqual(['openid organization:e2']);
});

it('sin empresas, o si es de plataforma, la cuenta no tiene empresa', async () => {
  oidc.checkAuth.mockReturnValue(conToken({}));
  const sesion = abrir(VUELTA);
  const inicio = sesion.iniciar();
  await empresas();
  await inicio;
  expect(sesion.estado()).toBe('sin-empresa');

  oidc.checkAuth.mockReturnValue(conToken({}, { roles: ['platform-admin'] }));
  TestBed.inject(Location).go(VUELTA);
  await sesion.iniciar();
  expect(sesion.estado()).toBe('sin-empresa');
});

it('si no se pueden leer las empresas, se puede reintentar', async () => {
  oidc.checkAuth.mockReturnValue(conToken({}));
  const sesion = abrir(VUELTA);
  const inicio = sesion.iniciar();
  await asentar();
  TestBed.inject(HttpTestingController)
    .expectOne(`${EMISOR}/account/organizations`)
    .flush('', { status: 503, statusText: 'x' });
  await inicio;
  expect(sesion.empresas()).toBeNull();
  expect(sesion.estado()).toBe('elegir-empresa');
});

it('Keycloak rechaza la empresa recordada: login normal; sin ella, sesión expirada', async () => {
  sessionStorage.setItem('sv.empresa', 'e9');
  const sesion = abrir('/?error=login_required&state=s');
  void sesion.iniciar();
  await asentar();
  expect(destino().searchParams.has('prompt')).toBe(false);
  expect(sessionStorage.getItem('sv.empresa')).toBeNull();

  await sesion.iniciar();
  expect(TestBed.inject(Location).path()).toBe('/sesion-expirada');
});

it('con varias empresas recuerda la activa en la pestaña para el próximo F5', async () => {
  const sesion = abrir(VUELTA);
  await sesion.iniciar();
  await empresas('e1', 'e2');
  expect(sessionStorage.getItem('sv.empresa')).toBe('e1');
  void sesion.elegirEmpresa('e2');
  await asentar();
  expect(sessionStorage.getItem('sv.empresa')).toBe('e2');
});

it('una sola renovación para todas las peticiones con el token vencido', async () => {
  const sesion = await activa();
  const vigente = await sesion.tokenVigente();
  await vi.advanceTimersByTimeAsync(600_000);
  expect(oidc.forceRefreshSession).not.toHaveBeenCalled(); // sin actividad no renueva sola

  const respuesta = new Subject();
  oidc.forceRefreshSession.mockReturnValue(respuesta);
  const pedidos = Promise.all([sesion.tokenVigente(), sesion.tokenVigente()]);
  const nuevo = token(carga({ e1: ['cajero'] }));
  respuesta.next({ isAuthenticated: true, accessToken: nuevo });
  expect(await pedidos).toEqual([nuevo, nuevo]);
  expect(nuevo).not.toBe(vigente);
  expect(oidc.forceRefreshSession).toHaveBeenCalledTimes(1);
  expect(sesion.claims()?.roles).toEqual(['cajero']);
});

it('con actividad renueva un minuto antes de vencer', async () => {
  await activa();
  oidc.forceRefreshSession.mockReturnValue(conToken({ e1: ['vendedor'] }));
  dispatchEvent(new Event('keydown'));
  await vi.advanceTimersByTimeAsync(539_000);
  expect(oidc.forceRefreshSession).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1_000);
  expect(oidc.forceRefreshSession).toHaveBeenCalledTimes(1);
});

it('lo que corre solo espera al usuario cuando el token venció (IDN-NF3)', async () => {
  const sesion = await activa();
  const listo = vi.fn();
  await vi.advanceTimersByTimeAsync(594_000);
  await sesion.esperarActividad(); // vigente: no espera
  await vi.advanceTimersByTimeAsync(1_000); // 5 s antes de exp: el router cierra justo en exp
  void sesion.esperarActividad().then(listo);
  await vi.advanceTimersByTimeAsync(7_200_000);
  expect(listo).not.toHaveBeenCalled();
  expect(oidc.forceRefreshSession).not.toHaveBeenCalled();
  dispatchEvent(new Event('pointerdown'));
  await asentar();
  expect(listo).toHaveBeenCalled();

  // También sigue si otra petición ya renovó
  oidc.forceRefreshSession.mockReturnValue(conToken({ e1: ['vendedor'] }));
  await sesion.renovar();
  await vi.advanceTimersByTimeAsync(600_000);
  const otra = sesion.esperarActividad();
  await sesion.renovar();
  await otra;
});

it('sin red la sesión sigue; si Keycloak rechaza, expira y recuerda la ruta', async () => {
  const sesion = await activa();
  TestBed.inject(Location).go('/clientes');
  await vi.advanceTimersByTimeAsync(600_000);
  oidc.forceRefreshSession.mockReturnValue(NEVER.pipe(timeout(0)));
  const pedido = sesion.tokenVigente();
  await asentar();
  expect(await pedido).toBeNull();
  expect(sesion.estado()).toBe('activa');
  expect(navegador.ir).not.toHaveBeenCalled();

  oidc.forceRefreshSession.mockReturnValue(of({ isAuthenticated: false, accessToken: '' }));
  expect(await sesion.renovar()).toBe(false);
  expect(sesion.estado()).toBe('sin-sesion');
  expect(navegador.ir).toHaveBeenCalledWith('/sesion-expirada');
  expect(sessionStorage.getItem('sv.retorno')).toBe('/clientes');
});

it('cambio de empresa en otra pestaña: recarga con esa empresa y avisa (R57)', async () => {
  const sesion = await activa();
  const canal = CanalFalso.ultimo;
  expect(canal.enviados).toEqual([{ tipo: 'activa', sub: 'u1', empresa: 'e1' }]);
  canal.onmessage?.({ data: { tipo: 'activa', sub: 'u1', empresa: 'e1' } });
  expect(navegador.ir).not.toHaveBeenCalled();

  canal.onmessage?.({ data: { tipo: 'activa', sub: 'u1', empresa: 'e2' } });
  expect(navegador.ir).toHaveBeenCalledWith('/');
  expect(sessionStorage.getItem('sv.empresa')).toBe('e2');
  expect(sesion.claims()).toBeNull();

  oidc.checkAuth.mockReturnValue(conToken({ e2: ['vendedor'] }));
  TestBed.inject(Location).go(VUELTA);
  await sesion.iniciar();
  expect(sesion.cambioExterno()).toBe(true);
  await empresas('e1', 'e2');
});

it('la renovación trae otra empresa u otra pestaña cambia de usuario: recarga', async () => {
  const sesion = await activa();
  oidc.forceRefreshSession.mockReturnValue(conToken({ e2: ['vendedor'] }));
  await sesion.renovar();
  expect(sessionStorage.getItem('sv.empresa')).toBe('e2');
  expect(await sesion.tokenVigente()).toBeNull();

  oidc.checkAuth.mockReturnValue(conToken({ e1: ['vendedor'] }));
  TestBed.inject(Location).go(VUELTA);
  await sesion.iniciar();
  await empresas('e1');
  CanalFalso.ultimo.onmessage?.({ data: { tipo: 'activa', sub: 'u2', empresa: 'e1' } });
  expect(sesion.claims()).toBeNull();
  expect(sessionStorage.getItem('sv.empresa')).toBeNull();
});

it('salir revoca, cierra en Keycloak aunque falle la revocación y avisa a las otras pestañas', async () => {
  const sesion = await activa();
  oidc.logoffAndRevokeTokens.mockReturnValue(throwError(() => new Error('x')));
  oidc.logoff.mockReturnValue(of(null));
  await sesion.salir();
  expect(oidc.logoff).toHaveBeenCalled();
  expect(sesion.claims()).toBeNull();
  expect(CanalFalso.ultimo.enviados.at(-1)).toEqual({ tipo: 'salida' });
});

it('salida en otra pestaña: olvida el token y muestra sesión expirada', async () => {
  const sesion = await activa();
  CanalFalso.ultimo.onmessage?.({ data: { tipo: 'salida' } });
  expect(await sesion.tokenVigente()).toBeNull();
  expect(navegador.ir).toHaveBeenCalledWith('/sesion-expirada');
  CanalFalso.ultimo.onmessage?.({ data: { tipo: 'salida' } });
  expect(navegador.ir).toHaveBeenCalledTimes(1);
});
