import { Location } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { OidcSecurityService } from 'angular-auth-oidc-client';
import { firstValueFrom, Subject, TimeoutError } from 'rxjs';
import { CONFIGURACION } from '../config/configuracion';
import { Navegador } from '../navegador';
import { AlmacenFlujo } from './almacen-flujo';
import { leerClaims } from './claims';

export interface EmpresaDelUsuario {
  readonly id: string;
  readonly nombre: string;
}

export type EstadoSesion = 'sin-sesion' | 'elegir-empresa' | 'sin-empresa' | 'activa';

type Mensaje =
  | { readonly tipo: 'activa'; readonly sub: string; readonly empresa: string }
  | { readonly tipo: 'salida' };

export const RUTA_EXPIRADA = '/sesion-expirada';

// sessionStorage, por pestaña y sin tokens (R565, R566)
const RETORNO = 'sv.retorno';
const EMPRESA = 'sv.empresa';
const AVISO = 'sv.aviso';
const FALLO = 'sv.fallo';

const MARGEN_MS = 60_000;
const REINTENTO_MS = 10_000;
/** La vida se cuenta desde que llega el token, algo después de emitido: se da por vencido antes que en el servidor. */
const HOLGURA_MS = 5_000;

/** Sesión OIDC, empresa activa y token (H-FE-01; 02-identidad H-IDN-01, H-IDN-04, H-IDN-10). */
@Injectable({ providedIn: 'root' })
export class Sesion {
  private readonly oidc = inject(OidcSecurityService);
  private readonly almacen = inject(AlmacenFlujo);
  private readonly http = inject(HttpClient);
  private readonly ubicacion = inject(Location);
  private readonly navegador = inject(Navegador);
  private readonly configuracion = inject(CONFIGURACION);

  private readonly token = signal<string | null>(null);
  readonly claims = computed(() => {
    const token = this.token();
    return token ? leerClaims(token) : null;
  });
  /** Empresas del usuario; null si no se pudieron consultar. */
  readonly empresas = signal<readonly EmpresaDelUsuario[] | null>(null);
  readonly estado = computed<EstadoSesion>(() => {
    const claims = this.claims();
    if (!claims) return 'sin-sesion';
    if (claims.plataforma) return 'sin-empresa';
    if (claims.empresas.length === 1) return 'activa';
    return this.empresas()?.length === 0 ? 'sin-empresa' : 'elegir-empresa';
  });
  readonly empresaId = computed(() =>
    this.estado() === 'activa' ? (this.claims()?.empresas[0] ?? null) : null,
  );
  /** La empresa cambió en otra pestaña (R57): el shell lo avisa después de la recarga. */
  readonly cambioExterno = signal(false);

  private readonly canal = new BroadcastChannel('sv-sesion');
  private vence = 0;
  private reloj?: ReturnType<typeof setTimeout>;
  private actividad = false;
  /** Hubo actividad o un token nuevo. */
  private readonly despertar = new Subject<void>();
  private renovacion: Promise<boolean> | null = null;

  constructor() {
    this.canal.onmessage = ({ data }: MessageEvent<Mensaje>) => {
      this.recibir(data);
    };
    const anotar = () => {
      this.actividad = true;
      this.despertar.next();
    };
    for (const evento of ['pointerdown', 'keydown']) addEventListener(evento, anotar, true);
    inject(DestroyRef).onDestroy(() => {
      this.canal.close();
      clearTimeout(this.reloj);
      for (const evento of ['pointerdown', 'keydown']) removeEventListener(evento, anotar, true);
    });
  }

  /** Antes de la primera navegación: completa el login o lleva a Keycloak (y entonces no termina). */
  async iniciar(): Promise<void> {
    const url = this.ubicacion.path();
    if (url.split('?')[0] === RUTA_EXPIRADA) return;
    const parametros = new URLSearchParams(url.split('?')[1]);
    if (parametros.has('state') && parametros.has('error')) {
      await this.trasRechazo();
      return;
    }
    const vuelta = parametros.has('state') && parametros.has('code');
    // El canje no pide solo el discovery, que se perdió con la recarga
    if (vuelta) await firstValueFrom(this.oidc.preloadAuthWellKnownDocument());
    // Un state desconocido (volver atrás en el navegador) rechaza checkAuth: se ingresa de nuevo
    const resultado = vuelta ? await firstValueFrom(this.oidc.checkAuth()).catch(() => null) : null;
    if (!resultado?.isAuthenticated) {
      this.almacen.clear(); // un state sirve una sola vez
      if (vuelta && sessionStorage.getItem(FALLO)) {
        sessionStorage.removeItem(FALLO);
        throw new Error('Keycloak autenticó al usuario, pero el SPA rechazó la respuesta');
      }
      if (vuelta) sessionStorage.setItem(FALLO, '1');
      await this.ingresar(vuelta ? '/' : url);
      return;
    }
    this.almacen.terminar();
    sessionStorage.removeItem(FALLO);
    this.aplicar(resultado.accessToken);
    this.ubicacion.replaceState(tomar(RETORNO) ?? '/');
    this.cambioExterno.set(tomar(AVISO) !== null);

    const claims = this.claims();
    if (!claims || claims.plataforma) return;
    const empresa = this.empresaId();
    if (!empresa) {
      sessionStorage.removeItem(EMPRESA);
      await this.cargarEmpresas();
      return;
    }
    this.canal.postMessage({ tipo: 'activa', sub: claims.sub, empresa } satisfies Mensaje);
    // Solo para ofrecer el cambio de empresa: no demora el arranque
    void this.cargarEmpresas().then(() => {
      if ((this.empresas()?.length ?? 0) > 1) sessionStorage.setItem(EMPRESA, empresa);
    });
  }

  /** Va a Keycloak y vuelve a `retorno`. La promesa no termina: la página se descarga. */
  async ingresar(retorno: string): Promise<never> {
    // "/" no pisa la ruta que se guardó al expirar la sesión
    if (retorno !== '/' && retorno !== '') sessionStorage.setItem(RETORNO, retorno);
    return this.autorizar(sessionStorage.getItem(EMPRESA));
  }

  /** Token nuevo para otra empresa, sin contraseña (R56). */
  async elegirEmpresa(id: string): Promise<never> {
    // La ruta actual puede apuntar a datos de la empresa anterior
    if (this.estado() === 'activa') sessionStorage.removeItem(RETORNO);
    else sessionStorage.setItem(RETORNO, this.ubicacion.path());
    sessionStorage.setItem(EMPRESA, id);
    return this.autorizar(id);
  }

  async cargarEmpresas(): Promise<void> {
    const url = `${this.configuracion.idpEmisor}/account/organizations`;
    const headers = { Authorization: `Bearer ${this.token() ?? ''}`, Accept: 'application/json' };
    try {
      const lista = await firstValueFrom(
        this.http.get<readonly { alias: string; name: string }[]>(url, { headers }),
      );
      this.empresas.set(lista.map(({ alias, name }) => ({ id: alias, nombre: name })));
    } catch {
      this.empresas.set(null);
    }
  }

  /** Token para una petición; renueva si venció. null: no hay sesión o no hay conexión. */
  async tokenVigente(): Promise<string | null> {
    if (this.token() && Date.now() >= this.vence) await this.renovar();
    return Date.now() < this.vence ? this.token() : null;
  }

  /**
   * Para lo que corre sin el usuario (suscripciones): con el token vencido, espera a que vuelva. Renovarlo antes
   * reiniciaría la inactividad máxima del IdP (IDN-NF3).
   */
  async esperarActividad(): Promise<void> {
    if (Date.now() < this.vence || this.actividad) return;
    await firstValueFrom(this.despertar);
  }

  /** Una sola renovación a la vez: el refresh token rota y reusarlo cierra la sesión (H-IDN-04). */
  renovar(): Promise<boolean> {
    this.renovacion ??= this.pedirRenovacion().finally(() => {
      this.renovacion = null;
    });
    return this.renovacion;
  }

  async salir(): Promise<void> {
    this.canal.postMessage({ tipo: 'salida' } satisfies Mensaje);
    this.olvidar();
    sessionStorage.removeItem(RETORNO);
    // Si la revocación falla, end_session cierra igual la sesión del IdP
    await firstValueFrom(this.oidc.logoffAndRevokeTokens()).catch(() =>
      firstValueFrom(this.oidc.logoff()),
    );
  }

  private async autorizar(empresa: string | null): Promise<never> {
    // authorize() no avisa si falla el discovery: se pide antes, y el error llega a main.ts
    await firstValueFrom(this.oidc.preloadAuthWellKnownDocument());
    this.oidc.authorize(undefined, {
      urlHandler: (direccion) => {
        const url = new URL(direccion);
        if (empresa) {
          url.searchParams.set('prompt', 'none');
          url.searchParams.set('scope', `openid organization:${empresa}`);
        }
        this.navegador.ir(url.href);
      },
    });
    return new Promise<never>(() => undefined);
  }

  /** Keycloak rechazó la petición: con empresa (prompt=none), porque no hay sesión o ya no es miembro. */
  private async trasRechazo(): Promise<void> {
    if (sessionStorage.getItem(EMPRESA)) {
      sessionStorage.removeItem(EMPRESA);
      await this.autorizar(null);
    }
    this.ubicacion.replaceState(RUTA_EXPIRADA);
  }

  private async pedirRenovacion(): Promise<boolean> {
    try {
      const { isAuthenticated, accessToken } = await firstValueFrom(
        this.oidc.forceRefreshSession(),
      );
      if (!isAuthenticated) throw new Error('la renovación no devolvió una sesión');
      this.aplicar(accessToken);
      return true;
    } catch (error) {
      if (error instanceof TimeoutError) {
        this.programar(REINTENTO_MS); // sin red: la sesión sigue
      } else {
        this.expirar();
      }
      return false;
    }
  }

  private aplicar(token: string): void {
    const antes = this.empresaId();
    this.token.set(token);
    const { vidaMs, empresas } = leerClaims(token);
    this.vence = Date.now() + vidaMs - HOLGURA_MS;
    this.actividad = false;
    this.programar(vidaMs - MARGEN_MS);
    this.despertar.next();
    if (antes && empresas[0] !== antes) this.cambiarA(empresas[0] ?? null);
  }

  /** Renueva antes de vencer solo si hubo actividad: así rige la inactividad máxima del IdP (IDN-NF3). */
  private programar(espera: number): void {
    clearTimeout(this.reloj);
    this.reloj = setTimeout(
      () => {
        if (this.actividad) void this.renovar();
        else if (Date.now() < this.vence) this.programar(REINTENTO_MS);
      },
      Math.max(espera, 0),
    );
  }

  private recibir(mensaje: Mensaje): void {
    const claims = this.claims();
    if (!claims) return;
    if (mensaje.tipo === 'salida') {
      this.olvidar();
      this.navegador.ir(RUTA_EXPIRADA);
    } else if (mensaje.sub !== claims.sub) {
      this.cambiarA(null);
    } else if (mensaje.empresa !== this.empresaId()) {
      this.cambiarA(mensaje.empresa);
    }
  }

  private cambiarA(empresa: string | null): void {
    this.olvidar();
    if (empresa) {
      sessionStorage.setItem(EMPRESA, empresa);
      sessionStorage.setItem(AVISO, '1');
    }
    this.navegador.ir('/');
  }

  private expirar(): void {
    const retorno = this.ubicacion.path();
    this.olvidar();
    if (retorno) sessionStorage.setItem(RETORNO, retorno);
    this.navegador.ir(RUTA_EXPIRADA);
  }

  private olvidar(): void {
    clearTimeout(this.reloj);
    this.token.set(null);
    this.vence = 0;
    sessionStorage.removeItem(EMPRESA);
  }
}

function tomar(clave: string): string | null {
  const valor = sessionStorage.getItem(clave);
  sessionStorage.removeItem(clave);
  return valor;
}
